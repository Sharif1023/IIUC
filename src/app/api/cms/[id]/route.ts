import type { NextRequest } from "next/server";
import { requirePermission } from "@/server/identity";
import { getCms, saveContent } from "@/server/cms";
import { transitionPublications } from "@/server/cms-workflow";
import { handle, HttpError, json, readBody, sameOrigin } from "@/server/http";

export const dynamic = "force-dynamic";
type Context={params:Promise<{id:string}>};

export function GET(request:NextRequest,{params}:Context) {
  return handle(async () => {
    await requirePermission(request,"cms.read");
    const requested=request.nextUrl.searchParams.get("revision");
    const revision=requested===null?undefined:Number(requested);
    if (revision!==undefined && (!Number.isSafeInteger(revision) || revision<1)) throw new HttpError(400,"Provide a valid revision number.");
    return json({item:await getCms((await params).id,revision)});
  });
}

export function PATCH(request:NextRequest,{params}:Context) {
  return handle(async () => {
    const user = await requirePermission(request,"cms.write");
    return json({item:await saveContent(user,await readBody(request),(await params).id)});
  });
}

export function DELETE(request:NextRequest,{params}:Context) {
  return handle(async () => {
    const user=await requirePermission(request,"cms.delete");
    sameOrigin(request);
    await transitionPublications([(await params).id],"delete",{},user.id);
    return json({ok:true});
  });
}
