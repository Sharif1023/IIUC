import type { NextRequest } from "next/server";
import { handle, json, readBody } from "@/server/http";
import { requirePermission } from "@/server/identity";
import { createFile, createVideo, isMultipart, listMedia } from "@/server/media";

export const runtime = "nodejs";

export function GET(request:NextRequest) {
  return handle(async()=>{
    await requirePermission(request,"media.read");
    return json({items:await listMedia()});
  });
}

export function POST(request:NextRequest) {
  return handle(async()=>{
    const user=await requirePermission(request,"media.manage");
    const item=isMultipart(request) ? await createFile(user,request) : await createVideo(user,await readBody(request));
    return json({item},201);
  });
}

