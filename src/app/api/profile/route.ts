import type { NextRequest } from "next/server";
import { requireUser, updateProfile } from "@/server/auth";
import { handle, json, readBody } from "@/server/http";

export const dynamic = "force-dynamic";
export function PATCH(request:NextRequest) {
  return handle(async () => json({user:await updateProfile(await requireUser(request),await readBody(request))}));
}
