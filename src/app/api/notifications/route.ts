import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { notifications } from "@/server/schema";
import { database } from "@/server/db";
import { and, desc, eq } from "drizzle-orm";
import { field, handle, HttpError, json, readBody, uuid } from "@/server/http";

export const dynamic = "force-dynamic";
export function GET(request:NextRequest) {
  return handle(async () => {
    const user = await requireUser(request);
    const items = await (await database()).select({id:notifications.id,title:notifications.title,body:notifications.body,
      read:notifications.read,createdAt:notifications.createdAt}).from(notifications)
      .where(eq(notifications.userId,user.id)).orderBy(desc(notifications.createdAt));
    return json({items});
  });
}
export function PATCH(request:NextRequest) {
  return handle(async () => {
    const user = await requireUser(request);
    const id = uuid(field(await readBody(request),"id",36));
    const [item] = await (await database()).update(notifications).set({read:true})
      .where(and(eq(notifications.id,id),eq(notifications.userId,user.id))).returning({id:notifications.id});
    if (!item) throw new HttpError(404,"Notification not found.");
    return json({ok:true});
  });
}
