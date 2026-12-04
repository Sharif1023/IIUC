import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import sharp from "sharp";
import { database } from "./db";
import type { User } from "./auth";
import { field, HttpError, sameOrigin, uuid } from "./http";
import { safeHttpsUrl, type CmsTransaction } from "./cms-values";
import { synchronizePublicationSchedule } from "./cms-schedule";
import { hasPermission } from "./identity";
import { audit, content } from "./schema";
import { mediaFiles, publicationMedia, publicationWorkflows } from "./schema-content";
import { homepageSections, websiteSettings } from "./schema-institution";
import { isPublicSiteMedia } from "./site-settings";

const maxUpload = 10 * 1024 * 1024;
const acceptedImages: Readonly<Record<string,readonly string[]>> = {
  "image/jpeg":["jpeg"], "image/png":["png"], "image/webp":["webp"], "image/gif":["gif"], "image/avif":["heif","avif"],
};
const fileFields = {
  id:mediaFiles.id, filename:mediaFiles.filename, type:mediaFiles.type, mimeType:mediaFiles.mimeType,
  size:mediaFiles.size, alt:mediaFiles.alt, category:mediaFiles.category, videoUrl:mediaFiles.videoUrl,
  createdAt:mediaFiles.createdAt, updatedAt:mediaFiles.updatedAt,
};
type Asset = Omit<typeof mediaFiles.$inferSelect,"data"|"createdBy"|"deleted">;
type UploadData = Pick<typeof mediaFiles.$inferInsert,"filename"|"type"|"mimeType"|"size"|"data"|"videoUrl">;

function urlFor(id:string) {return "/api/media/files/" + id;}
function expose(asset:Asset) {return {...asset,url:asset.type === "video" ? null : urlFor(asset.id)};}

export function isMultipart(request:NextRequest) {
  return request.headers.get("content-type")?.split(";",1)[0].trim().toLowerCase() === "multipart/form-data";
}

async function readUpload(request:NextRequest) {
  sameOrigin(request);
  if (!isMultipart(request)) throw new HttpError(415,"Send a file as multipart form data.");
  const maximum = maxUpload+65536;
  if (Number(request.headers.get("content-length")) > maximum) throw new HttpError(413,"Uploads may not exceed 10 MB.");
  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400,"Choose a file to upload.");
  const chunks:Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maximum) throw new HttpError(413,"Uploads may not exceed 10 MB.");
      chunks.push(value);
    }
  } catch (error) {
    void reader.cancel().catch(() => undefined);
    if (error instanceof HttpError) throw error;
    throw new HttpError(400,"The upload could not be read.");
  } finally {reader.releaseLock();}
  try {
    const buffer = new Uint8Array(length);
    let position = 0;
    for (const chunk of chunks) {buffer.set(chunk,position); position += chunk.byteLength;}
    return await new Response(buffer,{headers:{"Content-Type":request.headers.get("content-type")!}}).formData();
  } catch {throw new HttpError(400,"The uploaded form is invalid.");}
}

function uploadName(value:string) {
  const cleaned = value.split(/[\\/]/).at(-1)?.replace(/[\u0000-\u001f\u007f]/g,"").trim().slice(0,180);
  return cleaned && cleaned.isWellFormed() ? cleaned : "University file";
}

export async function validatedFile(form:FormData):Promise<UploadData> {
  const files = form.getAll("file");
  const file = files[0];
  if (files.length !== 1 || !(file instanceof File) || file.size === 0) throw new HttpError(400,"Choose one nonempty file.");
  if (file.size > maxUpload) throw new HttpError(413,"Uploads may not exceed 10 MB.");
  const filename = uploadName(file.name);
  const data = Buffer.from(await file.arrayBuffer());
  if (file.type === "application/pdf") {
    if (!/^%PDF-[12]\.\d/.test(data.subarray(0,8).toString("ascii")) ||
      !/%%EOF\s*$/.test(data.subarray(-1024).toString("latin1"))) {
      throw new HttpError(415,"Choose a valid PDF document.");
    }
    return {filename,type:"document",mimeType:"application/pdf",size:data.length,data,videoUrl:null};
  }
  if (!Object.hasOwn(acceptedImages,file.type)) throw new HttpError(415,"Use a JPEG, PNG, WebP, GIF, AVIF, or PDF file.");
  try {
    const image = sharp(data,{limitInputPixels:25_000_000, failOn:"error", animated:true});
    const metadata = await image.metadata();
    if (!metadata.format || !acceptedImages[file.type].includes(metadata.format) || !metadata.width || !metadata.height ||
      (metadata.pages ?? 1) > 1) throw new Error("Unsupported image format");
    const optimized = await image.rotate().resize({width:1920,height:1920,fit:"inside",withoutEnlargement:true}).webp({quality:82}).toBuffer();
    return {filename,type:"image",mimeType:"image/webp",size:optimized.length,data:optimized,videoUrl:null};
  } catch {
    throw new HttpError(415,"Choose a valid non-animated image with no more than 25 million pixels.");
  }
}

function video(value:unknown):Pick<UploadData,"filename"|"videoUrl"> {
  const videoUrl=field({videoUrl:value},"videoUrl",2000);
  if (!safeHttpsUrl(videoUrl)) throw new HttpError(400,"Use an HTTPS video link.");
  return {filename:new URL(videoUrl).hostname + " video",videoUrl};
}

function getDetails(input:Record<string,unknown>) {
  return {
    ...(input.alt !== undefined && {alt:field(input,"alt",240,0)}),
    ...(input.category !== undefined && {category:field(input,"category",80,0)}),
  };
}

async function record(tx:CmsTransaction,user:User,action:string,id:string) {
  await tx.insert(audit).values({id:randomUUID(),actorId:user.id,action,resourceId:id});
}

export async function listMedia() {
  const db=await database();
  const files=await db.select(fileFields).from(mediaFiles).where(eq(mediaFiles.deleted,false))
    .orderBy(desc(mediaFiles.updatedAt),asc(mediaFiles.id));
  return files.map(expose);
}

async function insert(user:User,data:UploadData,details:ReturnType<typeof getDetails>) {
  const id=randomUUID();
  return (await database()).transaction(async tx => {
    const [asset] = await tx.insert(mediaFiles).values({
      ...data,id,createdBy:user.id,alt:details.alt ?? "",category:details.category ?? "",
    }).returning(fileFields);
    await record(tx,user,"media.create",id);
    return expose(asset);
  });
}

export async function createFile(user:User,request:NextRequest) {
  const form=await readUpload(request);
  const details=getDetails({alt:form.get("alt") ?? undefined,category:form.get("category") ?? undefined});
  return insert(user,await validatedFile(form),details);
}

export function createVideo(user:User,input:Record<string,unknown>) {
  return insert(user,{...video(input.videoUrl),type:"video",mimeType:"text/uri-list",size:0,data:null},getDetails(input));
}

async function lock(tx:CmsTransaction,id:string) {
  const [asset]=await tx.select(fileFields).from(mediaFiles)
    .where(and(eq(mediaFiles.id,id),eq(mediaFiles.deleted,false))).limit(1).for("update");
  if (!asset) throw new HttpError(404,"Media record not found.");
  return asset;
}

async function isRevisionMedia(tx:CmsTransaction,id:string) {
  const [row]=await tx.select({id:publicationMedia.mediaId}).from(publicationMedia).where(eq(publicationMedia.mediaId,id)).limit(1);
  return !!row;
}

async function isConfiguredMedia(tx:CmsTransaction,id:string) {
  const link = urlFor(id);
  const [website]=await tx.select({id:websiteSettings.id}).from(websiteSettings).where(sql`${websiteSettings.value}->>'logoUrl' = ${link}`).limit(1);
  if (website) return true;
  const [homepage]=await tx.select({key:homepageSections.key}).from(homepageSections).where(sql`${homepageSections.copy}->>'imageUrl' = ${link}`).limit(1);
  return !!homepage;
}

export async function updateMedia(user:User,rawId:string,input:Record<string,unknown>) {
  const id=uuid(rawId).toLowerCase();
  const details=getDetails(input);
  const nextVideo=input.videoUrl!==undefined ? video(input.videoUrl) : undefined;
  if (!Object.keys(details).length && !nextVideo) throw new HttpError(400,"Provide media details to update.");
  return (await database()).transaction(async tx => {
    const asset = await lock(tx,id);
    if (nextVideo && asset.type !== "video") throw new HttpError(400,"Only video assets store a video link.");
    if (nextVideo && nextVideo.videoUrl !== asset.videoUrl && await isRevisionMedia(tx,id)) {
      throw new HttpError(409,"This video is linked to a saved publication. Create a new media record for the new link.");
    }
    const [changed]=await tx.update(mediaFiles).set({...details,...nextVideo,updatedAt:new Date()}).where(eq(mediaFiles.id,id)).returning(fileFields);
    await record(tx,user,"media.update",id);
    return expose(changed);
  });
}

export async function replaceFile(user:User,rawId:string,request:NextRequest) {
  const id=uuid(rawId).toLowerCase();
  const next=await validatedFile(await readUpload(request));
  const canPublish=await hasPermission(user,"cms.publish");
  return (await database()).transaction(async tx => {
    const asset=await lock(tx,id);
    if (asset.type !== next.type) throw new HttpError(400,"Choose a replacement file of the same media type.");
    if (!canPublish && (await isRevisionMedia(tx,id) || await isConfiguredMedia(tx,id))) {
      throw new HttpError(403,"Publishing permission is required to replace linked media.");
    }
    const [changed]=await tx.update(mediaFiles).set({...next,updatedAt:new Date()}).where(eq(mediaFiles.id,id)).returning(fileFields);
    await record(tx,user,"media.replace",id);
    return expose(changed);
  });
}

export async function deleteMedia(user:User,rawId:string) {
  const id=uuid(rawId).toLowerCase();
  await (await database()).transaction(async tx => {
    await lock(tx,id);
    if (await isRevisionMedia(tx,id) || await isConfiguredMedia(tx,id)) {
      throw new HttpError(409,"This media is used by a publication or website setting.");
    }
    await tx.update(mediaFiles).set({deleted:true,updatedAt:new Date()}).where(eq(mediaFiles.id,id));
    await record(tx,user,"media.delete",id);
  });
}

function headerFilename(filename:string,mimeType:string) {
  const extension=mimeType === "image/webp" ? ".webp" : ".pdf";
  const basename=filename.replace(/\.[^.]+$/,"");
  const encoded=encodeURIComponent(basename+extension).replace(/['()*]/g,character=>"%"+character.charCodeAt(0).toString(16));
  return `filename="university-file${extension}"; filename*=UTF-8''${encoded}`;
}

export async function serveMedia(user:User|null,rawId:string,head=false) {
  const id=uuid(rawId).toLowerCase();
  const canRead=!!user && await hasPermission(user,"media.read");
  const db=await database();
  if (!canRead) {
    await synchronizePublicationSchedule();
    const [row]=await db.select({id:publicationMedia.mediaId}).from(publicationMedia)
      .innerJoin(publicationWorkflows,and(eq(publicationWorkflows.contentId,publicationMedia.contentId),eq(publicationWorkflows.activeRevision,publicationMedia.revision)))
      .innerJoin(content,eq(content.id,publicationWorkflows.contentId))
      .where(and(eq(publicationMedia.mediaId,id),eq(content.published,true))).limit(1);
    if (!row && !await isPublicSiteMedia(id)) throw new HttpError(404,"Media record not found.");
  }
  const [file]=await db.select({filename:mediaFiles.filename,mimeType:mediaFiles.mimeType,data:mediaFiles.data,size:mediaFiles.size}).from(mediaFiles)
    .where(and(eq(mediaFiles.id,id),eq(mediaFiles.deleted,false))).limit(1);
  if (!file?.data) throw new HttpError(404,"Media record not found.");
  return new Response(head ? null : new Uint8Array(file.data),{
    headers:{
      "Cache-Control":"private, no-store",
      "Content-Type":file.mimeType,
      "Content-Length":String(file.size),
      "Content-Disposition":`inline; ${headerFilename(file.filename,file.mimeType)}`,
      "Content-Security-Policy":"default-src 'none'; sandbox",
      "Cross-Origin-Resource-Policy":"same-origin",
      "X-Content-Type-Options":"nosniff",
    },
  });
}

