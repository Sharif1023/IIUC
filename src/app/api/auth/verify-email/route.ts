import type { NextRequest } from "next/server";
import { requestCredential } from "@/server/identity-credential";
import { handle,json,readBody } from "@/server/http";

export function POST(request:NextRequest) {
  return handle(async ()=>json(await requestCredential(request,await readBody(request),"email-verification"),202));
}
