import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import type { User } from "./auth";
import { database } from "./db";
import { lockAdmissionCase,requireAdmissionDraft,type AdmissionDocumentKind } from "./erp-admissions";
import { erpRows } from "./erp-scope";
import { HttpError,sameOrigin } from "./http";
import { validatedFile } from "./media";
import { audit } from "./schema";

const maximum=5*1024*1024;

async function readDocument(request:NextRequest,kind:AdmissionDocumentKind) {
  sameOrigin(request);
  const contentType=request.headers.get("content-type")?.split(";",1)[0].trim().toLowerCase()||"";
  if (kind==="photo" ? !contentType.startsWith("image/") : !(contentType.startsWith("image/")||contentType==="application/pdf")) {
    throw new HttpError(415,kind==="photo"?"Choose an image for your photograph.":"Choose a PDF or image document.");
  }
  if (Number(request.headers.get("content-length"))>maximum) throw new HttpError(413,"Admissions documents may not exceed 5 MB.");
  const reader=request.body?.getReader();
  if (!reader) throw new HttpError(400,"Choose a document to upload.");
  const chunks:Uint8Array[]=[];
  let size=0;
  try {
    for (;;) {
      const chunk=await reader.read();
      if (chunk.done) break;
      size+=chunk.value.length;
      if (size>maximum) throw new HttpError(413,"Admissions documents may not exceed 5 MB.");
      chunks.push(chunk.value);
    }
  } catch (error) {
    void reader.cancel().catch(()=>undefined);
    if (error instanceof HttpError) throw error;
    throw new HttpError(400,"The admissions document could not be read.");
  } finally { reader.releaseLock(); }
  const suffix=contentType==="application/pdf"?"pdf":"image";
  const document=new FormData();
  document.set("file",new File([Buffer.concat(chunks,size)],`${kind}.${suffix}`,{type:contentType}));
  const validated=await validatedFile(document);
  if (!validated.data || validated.data.length>maximum) throw new HttpError(413,"Admissions documents may not exceed 5 MB.");
  return {bytes:validated.data.toString("base64"),contentType:validated.mimeType,filename:`${kind}.${validated.type==="image"?"webp":"pdf"}`};
}

export async function uploadAdmissionDocument(request:NextRequest,user:User,id:string,kind:AdmissionDocumentKind) {
  const db=await database();
  const [owner]=await erpRows(db,sql`SELECT a.id FROM applications a JOIN admission_cases c ON c.application_id=a.id
    WHERE a.id=${id} AND a.applicant_id=${user.id}`);
  if (!owner) throw new HttpError(404,"Admissions application not found.");
  const data=await readDocument(request,kind);
  await db.transaction(async tx=>{
    requireAdmissionDraft(await lockAdmissionCase(tx,id,user.id));
    await tx.execute(sql`INSERT INTO admission_documents(application_id,kind,filename,content_type,data)
      VALUES (${id},${kind},${data.filename},${data.contentType},decode(${data.bytes},'base64'))
      ON CONFLICT(application_id,kind) DO UPDATE SET filename=excluded.filename,content_type=excluded.content_type,data=excluded.data,
      created_at=now(),verified_by=NULL,verified_at=NULL`);
    await tx.insert(audit).values({id:randomUUID(),actorId:user.id,resourceId:id,action:"admissions.document-uploaded"});
  });
  return {kind,filename:data.filename};
}

export async function downloadAdmissionDocument(user:User,permissions:readonly string[],id:string,kind:AdmissionDocumentKind) {
  const review=permissions.includes("admissions.read")||permissions.includes("admissions.review");
  const studentRecords=kind==="photo"&&permissions.includes("academic.manage");
  const [document]=await erpRows<{filename:string;contentType:string;bytes:string}>(await database(),sql`
    SELECT d.filename,d.content_type AS "contentType",encode(d.data,'base64') AS bytes
    FROM admission_documents d JOIN applications a ON a.id=d.application_id
    WHERE a.id=${id} AND d.kind=${kind} AND (a.applicant_id=${user.id} OR (${review} AND a.status<>'draft')
      OR (${studentRecords} AND EXISTS(SELECT 1 FROM students WHERE admission_application_id=a.id)))`);
  if (!document) throw new HttpError(404,"Admissions document not found.");
  const disposition=kind==="photo"&&document.contentType==="image/webp"?"inline":"attachment";
  return new Response(Buffer.from(document.bytes,"base64"),{headers:{
    "Content-Type":document.contentType,"Content-Disposition":`${disposition}; filename="${document.filename}"`,
    "Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; sandbox",
  }});
}
