import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { erpAvailability } from "@/server/erp-scope";
import { handle,json } from "@/server/http";

export function GET(request:NextRequest) {
  return handle(async()=>{
    await requireUser(request);
    return json(await erpAvailability());
  });
}
