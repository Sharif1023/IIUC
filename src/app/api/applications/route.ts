import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { admissionScope, listApplications, writeApplication } from "@/server/applications";
import { handle, json, readBody } from "@/server/http";

export const dynamic = "force-dynamic";
export function GET(request:NextRequest) {
  return handle(async () => {
    const user=await requireUser(request);
    const access=await admissionScope(user,request.nextUrl.searchParams.get("scope"));
    return json({items:await listApplications(user,access)});
  });
}
export function POST(request:NextRequest) {
  return handle(async () => {
    const user = await requireUser(request);
    const access=await admissionScope(user,"own",true);
    return json({item:await writeApplication(user,await readBody(request),access)},201);
  });
}
