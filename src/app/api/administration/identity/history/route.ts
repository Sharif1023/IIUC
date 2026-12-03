import type { NextRequest } from "next/server";
import { requirePermission } from "@/server/identity";
import { adminLoginHistory } from "@/server/identity-admin";
import { handle,json } from "@/server/http";

export function GET(request:NextRequest) {
  return handle(async ()=>{
    await requirePermission(request,"audit.read");
    return json({items:await adminLoginHistory()});
  });
}
