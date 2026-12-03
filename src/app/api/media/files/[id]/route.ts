import type { NextRequest } from "next/server";
import { currentUser } from "@/server/auth";
import { handle } from "@/server/http";
import { serveMedia } from "@/server/media";

export const runtime = "nodejs";
type Context={params:Promise<{id:string}>};

export function GET(request:NextRequest,{params}:Context) {
  return handle(async()=>serveMedia(await currentUser(request),(await params).id));
}

export function HEAD(request:NextRequest,{params}:Context) {
  return handle(async()=>serveMedia(await currentUser(request),(await params).id,true));
}

