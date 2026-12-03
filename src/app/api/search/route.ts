import type { NextRequest } from "next/server";
import { currentUser } from "@/server/auth";
import { search } from "@/server/search";
import { handle, json } from "@/server/http";

export const dynamic = "force-dynamic";
export function GET(request:NextRequest) {
  return handle(async () => {
    const params = request.nextUrl.searchParams;
    return json({results:await search(params.get("q") || "",await currentUser(request),params.get("lang"))});
  });
}
