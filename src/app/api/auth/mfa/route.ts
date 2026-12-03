import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { changeAuthenticator } from "@/server/identity-mfa";
import { handle,json,readBody } from "@/server/http";

export function POST(request:NextRequest) {
  return handle(async ()=>json(await changeAuthenticator(request,await requireUser(request),await readBody(request))));
}
