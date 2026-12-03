import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { listCms, saveContent } from "@/server/cms";
import { handle, json, readBody } from "@/server/http";

export const dynamic = "force-dynamic";
export function GET(request:NextRequest) {
  return handle(async () => {
    await requireUser(request,["superadmin"]);
    return json({items:await listCms()});
  });
}
export function POST(request:NextRequest) {
  return handle(async () => {
    const user = await requireUser(request,["superadmin"]);
    return json({item:await saveContent(user,await readBody(request))},201);
  });
}
