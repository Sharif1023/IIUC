import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { PublicationStatus } from "@/content/editorial";
import { isCalendarDate } from "@/content/public-archives";
import { database } from "./db";
import { audit, content, type ContentItem } from "./schema";
import { publicationRevisions, publicationTransitions, publicationWorkflows } from "./schema-content";
import { liveSnapshot, type CmsTransaction, type PublicationSnapshot } from "./cms-values";
import { field, HttpError, uuid } from "./http";

type Workflow = typeof publicationWorkflows.$inferSelect;
export type LockedPublication = { item: ContentItem; workflow: Workflow; revision: typeof publicationRevisions.$inferSelect };
const actionPolicy = {
  submit: "cms.write", approve: "cms.approve", return: "cms.review",
  publish: "cms.publish", schedule: "cms.publish", archive: "cms.publish",
  reopen: "cms.write", delete: "cms.delete",
} as const;
export type PublicationAction = keyof typeof actionPolicy;
const allowedStates: Record<PublicationAction, PublicationStatus[]> = {
  submit:["draft"], approve:["review"], return:["review","approved","scheduled"],
  publish:["approved"], schedule:["approved"], archive:["published","scheduled","draft","review","approved"],
  reopen:["archived"], delete:["archived","draft","review","approved","published","scheduled"],
};
const targetStates: Record<PublicationAction, PublicationStatus> = {
  submit:"review", approve:"approved", return:"draft", publish:"published", schedule:"scheduled",
  archive:"archived", reopen:"draft", delete:"archived",
};

export function readPublicationAction(input: unknown): PublicationAction {
  if (typeof input !== "string" || !Object.hasOwn(actionPolicy,input)) throw new HttpError(400,"Choose a valid editorial action.");
  return input as PublicationAction;
}

export function permissionForPublicationAction(action: PublicationAction) {
  return actionPolicy[action];
}

export async function lockPublication(tx: CmsTransaction, id: string): Promise<LockedPublication> {
  const [item] = await tx.select().from(content).where(eq(content.id,id)).for("update");
  if (!item) throw new HttpError(404,"Content item not found.");
  let [workflow] = await tx.select().from(publicationWorkflows).where(eq(publicationWorkflows.contentId,id));
  if (!workflow) {
    // Newly seeded records receive their first tracked version when written.
    await tx.insert(publicationRevisions).values({
      contentId:id, number:1, title:item.title, description:item.description, body:item.body, meta:item.meta,
      richText:[], seo:{},
    });
    [workflow] = await tx.insert(publicationWorkflows).values({
      contentId:id,status:item.published?"published":"draft",currentRevision:1,activeRevision:item.published?1:null,
    }).returning();
  }
  const [revision] = await tx.select().from(publicationRevisions)
    .where(and(eq(publicationRevisions.contentId,id),eq(publicationRevisions.number,workflow.currentRevision)));
  return {item,workflow,revision};
}

export async function recordPublicationTransition(
  tx: CmsTransaction, id: string, revision: number, previousStatus: PublicationStatus,
  status: PublicationStatus, action: string, actorId: string | null, note = "",
) {
  await tx.insert(publicationTransitions).values({id:randomUUID(),contentId:id,revision,previousStatus,status,action,note,actorId});
  if (actorId) await tx.insert(audit).values({id:randomUUID(),actorId,action:"cms."+action,resourceId:id});
}

export async function projectPublishedRevision(tx: CmsTransaction,id:string,snapshot:PublicationSnapshot) {
  await tx.update(content).set({...await liveSnapshot(tx,snapshot),published:true}).where(eq(content.id,id));
}

function readDate(payload:Record<string,unknown>,key:string) {
  if (payload[key] === undefined || payload[key] === null || payload[key] === "") return null;
  const value=field(payload,key,40);
  const date=new Date(value);
  if (!isCalendarDate(value.slice(0,10)) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) || !Number.isFinite(date.getTime())) {
    throw new HttpError(400,"Dates require a time and an explicit time zone.");
  }
  return date;
}

export async function transitionPublications(ids:string[], action:PublicationAction, payload:Record<string,unknown>, actorId:string) {
  if (!ids.length || ids.length > 100) throw new HttpError(400,"Select between 1 and 100 publications.");
  const unique=[...new Set(ids.map(uuid))].sort();
  const note=payload.note===undefined?"":field(payload,"note",1200,0);
  const now=new Date();
  const scheduledAt=action==="schedule"?readDate(payload,"scheduledAt"):null;
  const expiry=action==="schedule"||action==="publish"?readDate(payload,"expiresAt"):null;
  if (action==="schedule" && (!scheduledAt || scheduledAt<=now)) throw new HttpError(400,"Choose a publication time in the future.");
  if (expiry && expiry <= (scheduledAt || now)) throw new HttpError(400,"The expiry time must be after publication.");
  return (await database()).transaction(async tx=>{
    for (const id of unique) {
      const {item,workflow,revision}=await lockPublication(tx,id);
      if (workflow.deletedAt) throw new HttpError(404,"Content item not found.");
      if (!allowedStates[action].includes(workflow.status)) {
        throw new HttpError(409,`“${revision.title}” cannot move from ${workflow.status} using this action.`);
      }
      if (action==="archive" && !item.published && workflow.status!=="scheduled") {
        throw new HttpError(409,"Only a published or scheduled article can be archived.");
      }
      const target=targetStates[action];
      const changes: Partial<Workflow> = {
        status:target, updatedAt:now, scheduledAt, scheduledExpiry:scheduledAt?expiry:null,
      };
      if (action==="approve") changes.reviewedBy=actorId;
      if (action==="return" || action==="reopen" || action==="submit") changes.reviewedBy=null;
      if (action==="publish") {
        await projectPublishedRevision(tx,id,revision);
        changes.activeRevision=workflow.currentRevision;
        changes.expiresAt=expiry;
      }
      if (action==="archive" || action==="delete") {
        await tx.update(content).set({published:false}).where(eq(content.id,id));
        changes.activeRevision=null;
        changes.expiresAt=null;
      }
      if (action==="delete") changes.deletedAt=now;
      await tx.update(publicationWorkflows).set(changes).where(eq(publicationWorkflows.contentId,id));
      await recordPublicationTransition(tx,id,workflow.currentRevision,workflow.status,target,action,actorId,note);
    }
    return unique.length;
  });
}
