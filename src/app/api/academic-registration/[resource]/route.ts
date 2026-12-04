import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { requirePermission } from "@/server/identity";
import { capabilities } from "@/server/identity-store";
import { handle, HttpError, json, readBody } from "@/server/http";
import { decideRegistration, registrationWorkspace, requestRegistration, submitCourseRegistration } from "@/server/erp-registration";
import { requireLearningSchema } from "@/server/erp-learning-db";

type Context = {params:Promise<{resource:string}>};

export function GET(request:NextRequest,{params}:Context) {
  return handle(async()=>{
    const user=await requireUser(request);
    if ((await params).resource!=="workspace") throw new HttpError(404,"Course registration resource not found.");
    const {permissions}=await capabilities(user);
    const officer=permissions.includes("academic.manage");
    if (!officer&&!permissions.includes("student.self")) throw new HttpError(403,"Your role cannot access course registration.");
    await requireLearningSchema(true);
    return json(await registrationWorkspace(user.id,officer,request.nextUrl.searchParams.get("semesterId")));
  });
}

export function POST(request:NextRequest,{params}:Context) {
  return handle(async()=>{
    const user=await requirePermission(request,"student.self");
    await requireLearningSchema(true);
    const body=await readBody(request);
    switch ((await params).resource) {
      case "enrollments": return json({enrollments:await submitCourseRegistration(user.id,body)},201);
      case "requests": return json({request:await requestRegistration(user.id,body)},201);
      default: throw new HttpError(404,"Course registration resource not found.");
    }
  });
}

export function PATCH(request:NextRequest,{params}:Context) {
  return handle(async()=>{
    const officer=await requirePermission(request,"academic.manage");
    await requireLearningSchema(true);
    if ((await params).resource!=="requests") throw new HttpError(404,"Course registration resource not found.");
    return json({request:await decideRegistration(officer.id,await readBody(request))});
  });
}
