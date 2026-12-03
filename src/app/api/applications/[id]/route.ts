import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { admissionScope, writeApplication } from "@/server/applications";
import { handle, json, readBody } from "@/server/http";

export const dynamic = "force-dynamic";
export function PATCH(request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  return handle(async () => {
    const user = await requireUser(request);
    const access=await admissionScope(user,request.nextUrl.searchParams.get("scope"),true);
    return json({item:await writeApplication(user,await readBody(request),access,(await params).id)});
  });
}
