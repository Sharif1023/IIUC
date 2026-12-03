import type { NextRequest } from "next/server";
import { requirePermission } from "@/server/identity";
import { adminRoles } from "@/server/identity-admin";
import { handle,json } from "@/server/http";

export function GET(request:NextRequest) {
  return handle(async ()=>{
    await requirePermission(request,"identity.manage");
    return json(await adminRoles());
  });
}
