import type { NextRequest } from "next/server";
import { synchronizePublicationSchedule } from "@/server/cms-schedule";
import { permissionForPublicationAction, readPublicationAction, transitionPublications } from "@/server/cms-workflow";
import { handle, HttpError, json, readBody } from "@/server/http";
import { requirePermission } from "@/server/identity";

export function POST(request:NextRequest) {
  return handle(async () => {
    const body=await readBody(request);
    const action=readPublicationAction(body.action);
    const user=await requirePermission(request,permissionForPublicationAction(action));
    if(!Array.isArray(body.ids) || body.ids.length>100 || body.ids.some(id=>typeof id!=="string")) {
      throw new HttpError(400,"Select between 1 and 100 publications.");
    }
    await synchronizePublicationSchedule();
    const updated=await transitionPublications(body.ids,action,body,user.id);
    return json({updated});
  });
}
