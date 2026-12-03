import type { NextRequest } from "next/server";
import { logout } from "@/server/auth";
import { handle, sameOrigin } from "@/server/http";

export const dynamic = "force-dynamic";
export function POST(request:NextRequest) {
  return handle(async () => {
    sameOrigin(request);
    return logout(request);
  });
}
