import type { NextRequest } from "next/server";
import { requirePermission } from "@/server/identity";
import { updateAdminUser } from "@/server/identity-admin";
import { handle,json,readBody } from "@/server/http";

export function PATCH(request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  return handle(async ()=>{
    const actor=await requirePermission(request,"identity.manage");
    return json({item:await updateAdminUser(actor,(await params).id,await readBody(request))});
  });
}
