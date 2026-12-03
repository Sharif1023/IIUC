import type { NextRequest } from "next/server";
import { getCmsHistory } from "@/server/cms";
import { handle, json } from "@/server/http";
import { requirePermission } from "@/server/identity";

export const dynamic="force-dynamic";
export function GET(request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  return handle(async () => {
    await requirePermission(request,"cms.read");
    return json(await getCmsHistory((await params).id));
  });
}
