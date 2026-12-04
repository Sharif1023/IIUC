import type { NextRequest } from "next/server";
import { downloadAdmissionDocument,uploadAdmissionDocument } from "@/server/admission-documents";
import { admissionScope } from "@/server/applications";
import { requireUser } from "@/server/auth";
import { admissionKind } from "@/server/erp-admissions";
import { requireErpVersion } from "@/server/erp-scope";
import { handle,json,uuid } from "@/server/http";
import { getUserPermissions } from "@/server/identity";

type Context={params:Promise<{resource:string;kind:string}>};

export function GET(request:NextRequest,{params}:Context) {
  return handle(async()=>{
    const user=await requireUser(request);
    await requireErpVersion(10);
    const {resource,kind}=await params;
    return downloadAdmissionDocument(user,await getUserPermissions(user.id),uuid(resource),admissionKind(kind));
  });
}

export function PUT(request:NextRequest,{params}:Context) {
  return handle(async()=>{
    const user=await requireUser(request);
    await requireErpVersion(10);
    await admissionScope(user,"own",true);
    const {resource,kind}=await params;
    return json(await uploadAdmissionDocument(request,user,uuid(resource),admissionKind(kind)),201);
  });
}
