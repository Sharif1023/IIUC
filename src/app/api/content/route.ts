import type { NextRequest } from "next/server";
import { listContent } from "@/server/content";
import { handle, json } from "@/server/http";

export const dynamic = "force-dynamic";
export function GET(request:NextRequest) {
  const params = request.nextUrl.searchParams;
  return handle(async () => json({items:await listContent({kind:params.get("kind") || undefined,section:params.get("section") || undefined})}));
}
