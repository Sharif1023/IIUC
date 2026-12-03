import type { NextRequest } from "next/server";
import { login } from "@/server/auth";
import { handle, readBody } from "@/server/http";

export const dynamic = "force-dynamic";
export function POST(request:NextRequest) {
  return handle(async () => login(request,await readBody(request)));
}
