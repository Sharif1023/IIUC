import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { saveContent } from "@/server/cms";
import { handle, json, readBody } from "@/server/http";

export const dynamic = "force-dynamic";
export function PATCH(request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  return handle(async () => {
    const user = await requireUser(request,["superadmin"]);
    return json({item:await saveContent(user,await readBody(request),(await params).id)});
  });
}
