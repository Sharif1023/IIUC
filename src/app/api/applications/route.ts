import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { applicationRoles, listApplications, writeApplication } from "@/server/applications";
import { handle, json, readBody } from "@/server/http";

export const dynamic = "force-dynamic";
export function GET(request:NextRequest) {
  return handle(async () => json({items:await listApplications(await requireUser(request,applicationRoles))}));
}
export function POST(request:NextRequest) {
  return handle(async () => {
    const user = await requireUser(request,["applicant"]);
    return json({item:await writeApplication(user,await readBody(request))},201);
  });
}
