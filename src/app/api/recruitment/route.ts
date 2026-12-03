import type { NextRequest } from "next/server";
import { handle, json, readBody } from "@/server/http";
import { submitRecruitmentApplication } from "@/server/recruitment";

export function POST(request: NextRequest) {
  return handle(async () => {
    await submitRecruitmentApplication(await readBody(request));
    return json({ ok: true }, 202);
  });
}
