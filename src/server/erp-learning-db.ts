import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { database } from "./db";
import { erpRows, requireErpVersion, type ErpTransaction } from "./erp-scope";
import { field, HttpError, uuid } from "./http";

export {erpRows as learningRows};
export type LearningTransaction=ErpTransaction;

export async function requireLearningSchema(registration=false) {
  await requireErpVersion(11);
  await requireErpVersion(9);
  if (!registration) return;
  const [schema]=await erpRows<{ready:boolean}>(await database(),sql`SELECT count(*)=2 AS ready FROM information_schema.columns
    WHERE table_schema=current_schema() AND table_name='students' AND column_name IN ('program_id','semester_id')`);
  if (!schema?.ready) throw new HttpError(503,"Course registration is awaiting the student program migration.");
}

export function idField(body:Record<string,unknown>,key:string) {
  return uuid(field(body,key,36));
}

export function decisionField(body:Record<string,unknown>) {
  const decision=body.decision;
  if (decision!=="approved"&&decision!=="declined") throw new HttpError(400,"Choose an approval decision.");
  return decision;
}

export async function recordLearningAudit(tx:LearningTransaction,actorId:string,action:string,resourceId:string) {
  await tx.execute(sql`INSERT INTO audit_events(id,actor_id,action,resource_id) VALUES (${randomUUID()},${actorId},${action},${resourceId})`);
}

