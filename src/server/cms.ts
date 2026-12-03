import { randomUUID } from "node:crypto";
import { asc, eq } from "drizzle-orm";
import { isSection } from "@/components/explore/sections";
import type { User } from "./auth";
import { database } from "./db";
import { audit, content } from "./schema";
import { field, HttpError, uuid } from "./http";

const identifier = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export async function listCms() {
  return (await database()).select().from(content).orderBy(asc(content.kind),asc(content.title));
}
function metadata(input:unknown):Record<string,string> {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new HttpError(400,"Provide the publication section.");
  const entries = Object.entries(input);
  if (entries.length > 40 || entries.some(([key,value]) => !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(key) || typeof value !== "string" || value.length > 24000)) {
    throw new HttpError(400,"Content metadata must contain short text fields.");
  }
  const meta = Object.fromEntries(entries) as Record<string,string>;
  if (!isSection(meta.section)) throw new HttpError(400,"Select an existing public website section.");
  if (meta.image && !/^\/images\/[\w.-]+$/.test(meta.image)) throw new HttpError(400,"Select a local website image.");
  if (meta.date && (!/^\d{4}-\d{2}-\d{2}$/.test(meta.date) || Number.isNaN(Date.parse(meta.date)))) throw new HttpError(400,"Use an ISO calendar date.");
  return meta;
}
export async function saveContent(user:User,body:Record<string,unknown>,id?:string) {
  if (id) uuid(id);
  return (await database()).transaction(async tx => {
    const [old] = id ? await tx.select().from(content).where(eq(content.id,id)).for("update") : [];
    if (id && !old) throw new HttpError(404,"Content item not found.");
    const data = {...old,...body};
    const slug = field(data,"slug",120);
    const kind = field(data,"kind",60);
    if (!identifier.test(slug) || !identifier.test(kind)) throw new HttpError(400,"Use lowercase words with hyphens for the slug and kind.");
    if (old && (old.slug !== slug || old.kind !== kind)) throw new HttpError(400,"Published identifiers cannot be changed.");
    if (typeof data.published !== "boolean") throw new HttpError(400,"Choose a publication state.");
    const changes = {slug,kind,title:field(data,"title",160),description:field(data,"description",500),
      body:field(data,"body",24000),meta:metadata(data.meta),published:data.published};
    const [item] = id ? await tx.update(content).set(changes).where(eq(content.id,id)).returning() :
      await tx.insert(content).values({...changes,id:randomUUID()}).returning();
    await tx.insert(audit).values({id:randomUUID(),actorId:user.id,action:id ? "cms.update" : "cms.create",resourceId:item.id});
    return item;
  });
}

