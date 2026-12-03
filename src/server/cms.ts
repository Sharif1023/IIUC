import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import type { User } from "./auth";
import { attachRevisionMedia, publicationSlugAndKind, validatedSnapshot } from "./cms-values";
import { synchronizePublicationSchedule } from "./cms-schedule";
import { lockPublication, projectPublishedRevision, recordPublicationTransition } from "./cms-workflow";
import { database } from "./db";
import { content, users } from "./schema";
import { publicationRevisions, publicationTransitions, publicationWorkflows } from "./schema-content";
import { HttpError, uuid } from "./http";

async function readPublications(id?: string, includeDeleted=false) {
  const db=await database();
  return db.select({item:content,workflow:publicationWorkflows,revision:publicationRevisions,authorName:users.name})
    .from(content).leftJoin(publicationWorkflows,eq(content.id,publicationWorkflows.contentId))
    .leftJoin(publicationRevisions,and(eq(content.id,publicationRevisions.contentId),eq(publicationWorkflows.currentRevision,publicationRevisions.number)))
    .leftJoin(users,eq(users.id,publicationRevisions.authorId))
    .where(and(id?eq(content.id,id):undefined,includeDeleted?undefined:isNull(publicationWorkflows.deletedAt)))
    .orderBy(asc(content.kind),asc(content.title));
}

type ReadRow = Awaited<ReturnType<typeof readPublications>>[number];
function workspaceItem({item,workflow,revision,authorName}:ReadRow) {
  return {
    ...item,
    title:revision?.title ?? item.title,description:revision?.description ?? item.description,
    body:revision?.body ?? item.body,meta:revision?.meta ?? item.meta,
    richText:revision?.richText ?? [],seo:revision?.seo ?? {},
    status:workflow?.status ?? (item.published?"published":"draft"),
    revision:revision?.number ?? 1,authorId:revision?.authorId ?? null,authorName,
    activeRevision:workflow?.activeRevision ?? (item.published?1:null),
    reviewedBy:workflow?.reviewedBy ?? null,scheduledAt:workflow?.scheduledAt ?? null,
    expiresAt:workflow?.scheduledAt ? workflow.scheduledExpiry : workflow?.expiresAt ?? null,
    deletedAt:workflow?.deletedAt ?? null,updatedAt:workflow?.updatedAt ?? null,
  };
}

export async function listCms() {
  await synchronizePublicationSchedule();
  return (await readPublications()).map(workspaceItem);
}

export async function getCms(id:string,revisionNumber?:number) {
  uuid(id);
  await synchronizePublicationSchedule();
  const [row]=await readPublications(id);
  if (!row) throw new HttpError(404,"Content item not found.");
  if (revisionNumber===undefined || revisionNumber===row.revision?.number || (!row.revision && revisionNumber===1)) return workspaceItem(row);
  const db=await database();
  const [found]=await db.select({revision:publicationRevisions,authorName:users.name}).from(publicationRevisions)
    .leftJoin(users,eq(users.id,publicationRevisions.authorId))
    .where(and(eq(publicationRevisions.contentId,id),eq(publicationRevisions.number,revisionNumber)));
  if (!found) throw new HttpError(404,"Publication revision not found.");
  return workspaceItem({...row,...found});
}

export async function getCmsHistory(id:string) {
  uuid(id);
  await synchronizePublicationSchedule();
  const [row]=await readPublications(id,true);
  if (!row) throw new HttpError(404,"Content item not found.");
  const db=await database();
  const versions=await db.select({revision:publicationRevisions,authorName:users.name}).from(publicationRevisions)
    .leftJoin(users,eq(users.id,publicationRevisions.authorId))
    .where(eq(publicationRevisions.contentId,id)).orderBy(desc(publicationRevisions.number));
  const transitions=await db.select({event:publicationTransitions,actorName:users.name}).from(publicationTransitions)
    .leftJoin(users,eq(users.id,publicationTransitions.actorId))
    .where(eq(publicationTransitions.contentId,id)).orderBy(desc(publicationTransitions.createdAt));
  return {
    revisions: versions.length ? versions.map(({revision,authorName})=>({...revision,authorName})) : [{
      contentId:id,number:1,title:row.item.title,description:row.item.description,body:row.item.body,meta:row.item.meta,
      richText:[],seo:{},authorId:null,authorName:null,createdAt:null,
    }],
    events:transitions.map(({event,actorName})=>({...event,actorName})),
  };
}

export async function saveContent(user:User,body:Record<string,unknown>,id?:string) {
  if (id) uuid(id);
  const legacy = user.role==="superadmin" && body.workflow!==true && typeof body.published==="boolean";
  if (body.revision!==undefined && (typeof body.revision!=="number" || !Number.isSafeInteger(body.revision) || body.revision<1)) {
    throw new HttpError(400,"Provide a valid revision number.");
  }
  await synchronizePublicationSchedule();
  const target=await (await database()).transaction(async tx=>{
    const previous=id ? await lockPublication(tx,id) : undefined;
    const previousWorkflow=previous?.workflow;
    if (previousWorkflow?.deletedAt) throw new HttpError(404,"Content item not found.");
    if (body.revision!==undefined && previousWorkflow && previousWorkflow.currentRevision!==body.revision) {
      throw new HttpError(409,"Another editor changed this publication. Reload before saving.");
    }
    if (!legacy && previousWorkflow && previousWorkflow.status!=="draft" && previousWorkflow.status!=="published") {
      throw new HttpError(409,"Return this publication to draft before editing.");
    }
    const data={...previous?.item,...previous?.revision,...body};
    const {slug,kind}=publicationSlugAndKind(data);
    if (previous && (previous.item.slug!==slug || previous.item.kind!==kind)) {
      throw new HttpError(400,"Published identifiers cannot be changed.");
    }
    const snapshot=validatedSnapshot(data,previous?.revision);
    if (kind==="person" && previous) {
      const staff=(meta:Record<string,string>)=>["Staff","Professional staff"].includes(meta.staffGroup||meta.category);
      if (staff(previous.revision.meta)!==staff(snapshot.meta)) {
        throw new HttpError(400,"An existing profile keeps its faculty or staff classification.");
      }
    }
    const contentId=id ?? randomUUID();
    const number=(previousWorkflow?.currentRevision ?? 0)+1;
    const status=legacy && body.published ? "published" : "draft";
    const activeRevision=legacy ? body.published ? number : null : previousWorkflow?.activeRevision ?? null;
    if (!previous) {
      await tx.insert(content).values({
        id:contentId,slug,kind,title:snapshot.title,description:snapshot.description,body:snapshot.body,
        meta:snapshot.meta,published:false,
      });
    }
    await tx.insert(publicationRevisions).values({contentId,number,...snapshot,authorId:user.id});
    await attachRevisionMedia(tx,contentId,number,snapshot.meta);
    if (legacy) {
      if (body.published) await projectPublishedRevision(tx,contentId,snapshot);
      else await tx.update(content).set({published:false}).where(eq(content.id,contentId));
    }
    const workflow={
      status, currentRevision:number, activeRevision, reviewedBy:legacy && body.published?user.id:null,
      scheduledAt:null,scheduledExpiry:null,expiresAt:legacy?null:previousWorkflow?.expiresAt ?? null,updatedAt:new Date(),
    } as const;
    if (previous) await tx.update(publicationWorkflows).set(workflow).where(eq(publicationWorkflows.contentId,contentId));
    else await tx.insert(publicationWorkflows).values({contentId,...workflow});
    await recordPublicationTransition(tx,contentId,number,previousWorkflow?.status ?? "draft",status,id?"update":"create",user.id);
    return contentId;
  });
  return getCms(target);
}

