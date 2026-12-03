import type { NextRequest } from "next/server";
import { consumeCredential } from "@/server/identity-credential";
import { handle,json,readBody } from "@/server/http";

export function POST(request:NextRequest) {
  return handle(async ()=>json(await consumeCredential(await readBody(request),"email-verification")));
}
