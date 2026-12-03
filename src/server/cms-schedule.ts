import { and, asc, eq, isNull, lte, or } from "drizzle-orm";
import { database } from "./db";
import { content } from "./schema";
import { publicationWorkflows } from "./schema-content";
import { lockPublication, projectPublishedRevision, recordPublicationTransition } from "./cms-workflow";

let synchronization: Promise<void> | undefined;

export function synchronizePublicationSchedule():Promise<void> {
  synchronization ??= synchronize().finally(()=>{synchronization=undefined;});
  return synchronization;
}

async function synchronize() {
  const now=new Date();
  const db=await database();
  const due=await db.select({id:publicationWorkflows.contentId}).from(publicationWorkflows).where(
    and(isNull(publicationWorkflows.deletedAt),or(
      and(eq(publicationWorkflows.status,"scheduled"),lte(publicationWorkflows.scheduledAt,now)),
      lte(publicationWorkflows.expiresAt,now),
    )),
  ).orderBy(asc(publicationWorkflows.contentId));
  if (!due.length) return;
  await db.transaction(async tx=>{
    for (const {id} of due) {
      const {workflow,revision}=await lockPublication(tx,id);
      if (workflow.deletedAt) continue;
      if (workflow.status==="scheduled" && workflow.scheduledAt && workflow.scheduledAt<=now) {
        const expired=!!workflow.scheduledExpiry && workflow.scheduledExpiry<=now;
        const status=expired?"archived":"published";
        if (expired) await tx.update(content).set({published:false}).where(eq(content.id,id));
        else await projectPublishedRevision(tx,id,revision);
        await tx.update(publicationWorkflows).set({
          status,activeRevision:expired?null:workflow.currentRevision, expiresAt:expired?null:workflow.scheduledExpiry,
          scheduledAt:null,scheduledExpiry:null,updatedAt:now,
        }).where(eq(publicationWorkflows.contentId,id));
        await recordPublicationTransition(tx,id,workflow.currentRevision,workflow.status,status,expired?"expire":"release",null);
        continue;
      }
      if (workflow.expiresAt && workflow.expiresAt<=now) {
        const status=workflow.status==="published"?"archived":workflow.status;
        await tx.update(content).set({published:false}).where(eq(content.id,id));
        await tx.update(publicationWorkflows).set({status,activeRevision:null,expiresAt:null,updatedAt:now})
          .where(eq(publicationWorkflows.contentId,id));
        await recordPublicationTransition(tx,id,workflow.currentRevision,workflow.status,status,"expire",null);
      }
    }
  });
}
