import type { NextRequest } from "next/server";
import { getContent } from "@/server/content";
import { handle, HttpError, json } from "@/server/http";

export const dynamic = "force-dynamic";
export function GET(_request:NextRequest,{params}:{params:Promise<{slug:string}>}) {
  return handle(async () => {
    const item = await getContent((await params).slug);
    if (!item) throw new HttpError(404,"Publication not found.");
    return json({item});
  });
}
