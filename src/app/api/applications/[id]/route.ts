import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { applicationRoles, writeApplication } from "@/server/applications";
import { handle, json, readBody } from "@/server/http";

export const dynamic = "force-dynamic";
export function PATCH(request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  return handle(async () => {
    const user = await requireUser(request,applicationRoles);
    return json({item:await writeApplication(user,await readBody(request),(await params).id)});
  });
}
