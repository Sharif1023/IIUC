import { getPublicSite } from "@/server/site-settings";
import { handle, json } from "@/server/http";

export const dynamic = "force-dynamic";
export function GET() {
  return handle(async()=>json(await getPublicSite()));
}

