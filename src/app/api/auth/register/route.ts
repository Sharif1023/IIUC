import type { NextRequest } from "next/server";
import { register } from "@/server/auth";
import { handle, readBody } from "@/server/http";

export const dynamic = "force-dynamic";
export function POST(request:NextRequest) {
  return handle(async () => register(request,await readBody(request)));
}
