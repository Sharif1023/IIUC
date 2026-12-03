import type { NextRequest } from "next/server";
import { database } from "@/server/db";
import { subscribers } from "@/server/schema";
import { emailField, handle, json, readBody } from "@/server/http";

export const dynamic = "force-dynamic";
export function POST(request:NextRequest) {
  return handle(async () => {
    const email = emailField(await readBody(request));
    await (await database()).insert(subscribers).values({email}).onConflictDoNothing();
    return json({ok:true});
  });
}
