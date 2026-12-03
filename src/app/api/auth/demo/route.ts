import { demoAccounts } from "@/server/db";
import { json } from "@/server/http";

export const dynamic = "force-dynamic";
export function GET() {
  return json({accounts:demoAccounts()});
}
