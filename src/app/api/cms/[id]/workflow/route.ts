import type { NextRequest } from "next/server";
import { getCms } from "@/server/cms";
import { synchronizePublicationSchedule } from "@/server/cms-schedule";
import { permissionForPublicationAction, readPublicationAction, transitionPublications } from "@/server/cms-workflow";
import { handle, json, readBody, HttpError } from "@/server/http";
import { requirePermission } from "@/server/identity";

export function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  return handle(async () => {
    const body=await readBody(request);
    const action=readPublicationAction(body.action);
    const user=await requirePermission(request,permissionForPublicationAction(action));
    if (action==="delete") throw new HttpError(400,"Use the publication removal action.");
    const {id}=await params;
    await synchronizePublicationSchedule();
    await transitionPublications([id],action,body,user.id);
    return json({item:await getCms(id)});
  });
}
