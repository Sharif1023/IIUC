import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { capabilities } from "@/server/identity-store";
import { handle, HttpError, json, readBody } from "@/server/http";
import { attendanceAccess, attendanceRoster, attendanceWorkspace, createAttendanceSession, decideAttendance, requestAttendance,
  saveAttendanceRoster, updateAttendanceThreshold } from "@/server/erp-attendance";
import { requireLearningSchema } from "@/server/erp-learning-db";

type Context = {params:Promise<{resource:string}>};
async function actor(request:NextRequest) {
  const user=await requireUser(request);
  const access=attendanceAccess(user.id,(await capabilities(user)).permissions);
  await requireLearningSchema();
  return access;
}

export function GET(request:NextRequest,{params}:Context) {
  return handle(async()=>{
    const access=await actor(request),query=request.nextUrl.searchParams;
    switch ((await params).resource) {
      case "workspace": return json(await attendanceWorkspace(access,query.get("semesterId"),query.get("month")));
      case "roster": return json(await attendanceRoster(access,query.get("sessionId")));
      default: throw new HttpError(404,"Attendance resource not found.");
    }
  });
}

export function POST(request:NextRequest,{params}:Context) {
  return handle(async()=>{
    const access=await actor(request),body=await readBody(request);
    switch ((await params).resource) {
      case "sessions": return json({session:await createAttendanceSession(access,body)},201);
      case "requests": return json({request:await requestAttendance(access,body)},201);
      default: throw new HttpError(404,"Attendance resource not found.");
    }
  });
}

export function PATCH(request:NextRequest,{params}:Context) {
  return handle(async()=>{
    const access=await actor(request),body=await readBody(request);
    switch ((await params).resource) {
      case "roster": return json({session:await saveAttendanceRoster(access,body)});
      case "requests": return json({request:await decideAttendance(access,body)});
      case "threshold": return json({semester:await updateAttendanceThreshold(access,body)});
      default: throw new HttpError(404,"Attendance resource not found.");
    }
  });
}
