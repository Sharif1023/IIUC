import type { NextRequest } from "next/server";
import { requirePermission } from "@/server/identity";
import { adminUsers,createAdminUser } from "@/server/identity-admin";
import { handle,json,readBody } from "@/server/http";

export function GET(request:NextRequest) {
  return handle(async ()=>{
    await requirePermission(request,"identity.manage");
    const q=request.nextUrl.searchParams.get("q")?.trim().slice(0,100) ?? "";
    const page=Math.max(1,Math.min(1000,Number.parseInt(request.nextUrl.searchParams.get("page") ?? "1",10) || 1));
    return json(await adminUsers(q,page));
  });
}
export function POST(request:NextRequest) {
  return handle(async ()=>{
    const actor=await requirePermission(request,"identity.manage");
    return json({item:await createAdminUser(actor,await readBody(request))},201);
  });
}
