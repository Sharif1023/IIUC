import type { NextRequest } from "next/server";
import { requirePermission } from "@/server/identity";
import { updateRolePermissions } from "@/server/identity-admin";
import { handle,json,readBody } from "@/server/http";

export function PATCH(request:NextRequest,{params}:{params:Promise<{code:string}>}) {
  return handle(async ()=>{
    const actor=await requirePermission(request,"identity.manage");
    return json({role:await updateRolePermissions(actor,(await params).code,await readBody(request))});
  });
}
