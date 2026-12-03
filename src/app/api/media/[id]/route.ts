import type { NextRequest } from "next/server";
import { handle, json, readBody, sameOrigin } from "@/server/http";
import { requirePermission } from "@/server/identity";
import { deleteMedia, replaceFile, updateMedia } from "@/server/media";

export const runtime = "nodejs";
type Context={params:Promise<{id:string}>};

export function POST(request:NextRequest,{params}:Context) {
  return handle(async()=>{
    const user=await requirePermission(request,"media.manage");
    return json({item:await replaceFile(user,(await params).id,request)});
  });
}

export function PATCH(request:NextRequest,{params}:Context) {
  return handle(async()=>{
    const user=await requirePermission(request,"media.manage");
    return json({item:await updateMedia(user,(await params).id,await readBody(request))});
  });
}

export function DELETE(request:NextRequest,{params}:Context) {
  return handle(async()=>{
    sameOrigin(request);
    const user=await requirePermission(request,"media.manage");
    await deleteMedia(user,(await params).id);
    return json({ok:true});
  });
}

