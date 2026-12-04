import type { NextRequest } from "next/server";
import { academicScope } from "@/server/academic-access";
import { readAcademicCatalog } from "@/server/academic-catalog";
import { saveAcademicRecord } from "@/server/academic-records";
import { requireUser } from "@/server/auth";
import { requireErpVersion } from "@/server/erp-scope";
import { handle, json, readBody } from "@/server/http";

type Context={params:Promise<{resource:string}>};

export function GET(request:NextRequest,{params}:Context) {
  return handle(async()=>{
    const user=await requireUser(request);
    const {resource}=await params;
    await requireErpVersion(9);
    return json(await readAcademicCatalog(await academicScope(user),resource,request.nextUrl.searchParams));
  });
}

export function POST(request:NextRequest,{params}:Context) {
  return handle(async()=>{
    const user=await requireUser(request);
    const {resource}=await params;
    const body=await readBody(request);
    await requireErpVersion(9);
    return json(await saveAcademicRecord(await academicScope(user),resource,body),body.id ? 200 : 201);
  });
}
