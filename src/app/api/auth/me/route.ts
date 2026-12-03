import type { NextRequest } from "next/server";
import { currentUser,sessionAccountView } from "@/server/auth";
import { handle, json } from "@/server/http";

export const dynamic = "force-dynamic";
export function GET(request:NextRequest) {
  return handle(async () => {
    const user=await currentUser(request);
    return json({user:user ? await sessionAccountView(user) : null});
  });
}
