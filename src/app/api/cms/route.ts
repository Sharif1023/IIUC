import type { NextRequest } from "next/server";
import { requirePermission } from "@/server/identity";
import { listCms, saveContent } from "@/server/cms";
import { handle, json, readBody } from "@/server/http";

export const dynamic = "force-dynamic";
export function GET(request:NextRequest) {
  return handle(async () => {
    await requirePermission(request,"cms.read");
    return json({items:await listCms()});
  });
}
export function POST(request:NextRequest) {
  return handle(async () => {
    const user = await requirePermission(request,"cms.write");
    return json({item:await saveContent(user,await readBody(request))},201);
  });
}
