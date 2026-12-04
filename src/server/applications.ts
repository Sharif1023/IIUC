import { randomUUID } from "node:crypto";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import { database, demoEnabled } from "./db";
import type { User } from "./auth";
import { applications, audit, content, notifications, users } from "./schema";
import { universitySettings } from "./schema-institution";
import { field, HttpError, uuid } from "./http";
import { capabilities, emailRequired, type IdentityTransaction } from "./identity-store";
import { legacyIdentityRoles } from "./identity-policy";
import { synchronizePublicationSchedule } from "./cms-schedule";

type AdmissionScope = "own" | "review";
export async function admissionScope(user:User,requested:string|null,write=false):Promise<AdmissionScope> {
  if (requested && requested!=="own" && requested!=="review") throw new HttpError(400,"Choose an admissions scope.");
  const {roles,permissions,active}=await capabilities(user);
  const applicant=active && roles.includes("applicant");
  const scope=requested || (applicant ? "own" : "review");
  if (scope==="own") {
    if (!applicant) throw new HttpError(403,"This account has no applicant workspace.");
    return scope;
  }
  if (!permissions.includes("admissions.review")&&(write||!permissions.includes("admissions.read"))) {
    throw new HttpError(403,"This account has no access to the admissions review queue.");
  }
  return "review";
}
const applicationFields = {
  id:applications.id, applicantId:applications.applicantId, applicantName:users.name,
  programSlug:applications.programSlug, programTitle:content.title, statement:applications.statement,
  status:applications.status, createdAt:applications.createdAt, updatedAt:applications.updatedAt,
};
export async function listApplications(user:User,access:AdmissionScope) {
  const db = await database();
  const migration=await db.execute<{ready:boolean}>(sql`SELECT EXISTS(SELECT 1 FROM schema_migrations WHERE version=10) AS ready`);
  const formalAdmissions=(migration as {rows:{ready:boolean}[]}).rows[0].ready;
  // Admissions staff only receive submitted applications and their decisions.
  const scope = access === "own" ? eq(applications.applicantId,user.id) : ne(applications.status,"draft");
  const fields=formalAdmissions?{...applicationFields,formal:sql<boolean>`EXISTS(
    SELECT 1 FROM admission_cases c WHERE c.application_id=${applications.id})`}:applicationFields;
  return db.select(fields).from(applications)
    .innerJoin(users,eq(users.id,applications.applicantId)).innerJoin(content,eq(content.slug,applications.programSlug))
    .where(scope).orderBy(desc(applications.updatedAt));
}

export async function applicationReviewers(tx:IdentityTransaction) {
  const fallbackRoles=sql.join(Object.entries(legacyIdentityRoles).map(([legacy,code])=>sql`(${legacy}::text,${code}::text)`),sql`, `);
  const result=await tx.execute<{id:string}>(sql`
    SELECT u.id FROM users u
    LEFT JOIN identity_accounts a ON a.user_id=u.id
    LEFT JOIN (VALUES ${fallbackRoles}) AS fallback(legacy_role,role_code) ON fallback.legacy_role=u.role
    WHERE (${demoEnabled()} OR NOT u.demo)
      AND a.status IS DISTINCT FROM 'suspended'
      AND (NOT ${emailRequired()} OR a.user_id IS NULL OR a.verified_at IS NOT NULL)
      AND (u.role='superadmin' OR EXISTS (
        SELECT 1 FROM identity_role_permissions p
        WHERE p.permission_code='admissions.review' AND (
          (a.user_id IS NULL AND p.role_code=fallback.role_code) OR EXISTS (
            SELECT 1 FROM identity_user_roles r WHERE r.user_id=u.id AND r.role_code=p.role_code
          )
        )
      ))`);
  return (result as {rows:{id:string}[]}).rows;
}

export async function writeApplication(user:User,body:Record<string,unknown>,access:AdmissionScope,id?:string) {
  if (id) uuid(id);
  if (access==="own") await synchronizePublicationSchedule();
  const db = await database();
  const applicationId = id || randomUUID();
  return db.transaction(async tx => {
    const migration=await tx.execute<{ready:boolean}>(sql`SELECT EXISTS(SELECT 1 FROM schema_migrations WHERE version=10) AS ready`);
    const formalAdmissions=(migration as {rows:{ready:boolean}[]}).rows[0].ready;
    const [setting] = await tx.select({value:universitySettings.value}).from(universitySettings).limit(1);
    const notify = setting?.value.notificationsEnabled !== false;
    if (access === "own") {
      if (formalAdmissions) await tx.execute(sql`SELECT id FROM users WHERE id=${user.id} FOR UPDATE`);
      const [previous] = id ? await tx.select().from(applications)
        .where(and(eq(applications.id,id),eq(applications.applicantId,user.id))).for("update") : [];
      if (id && !previous) throw new HttpError(404,"Application not found.");
      if (previous && previous.status !== "draft") throw new HttpError(409,"Submitted applications cannot be edited.");
      const data = {...previous,...body};
      const programSlug = field(data,"programSlug",120);
      if (formalAdmissions) {
        const result=await tx.execute<{managed:boolean}>(sql`SELECT (EXISTS(
          SELECT 1 FROM admission_cases WHERE application_id=${id??null}::uuid) OR EXISTS(
          SELECT 1 FROM admission_intakes i JOIN admission_sessions s ON s.id=i.session_id
          JOIN content_items p ON p.id=i.program_id WHERE p.slug=${programSlug} AND s.published
        )) AS managed`);
        if ((result as {rows:{managed:boolean}[]}).rows[0].managed) throw new HttpError(409,"Use the formal admissions workspace for this program.");
      }
      const status = data.status ?? "draft";
      if (status !== "draft" && status !== "submitted") throw new HttpError(400,"Choose draft or submitted as the application status.");
      const statement = field({...data,statement:data.statement ?? ""},"statement",5000,status === "submitted" ? 10 : 0);
      const [program] = await tx.select({title:content.title}).from(content)
        .where(and(eq(content.slug,programSlug),eq(content.kind,"program"),eq(content.published,true))).for("share");
      if (!program) throw new HttpError(400,"Choose a program from the current catalog.");
      const changes = {programSlug,status,statement,updatedAt:new Date()} as const;
      if (id) await tx.update(applications).set(changes).where(eq(applications.id,id));
      else await tx.insert(applications).values({...changes,id:applicationId,applicantId:user.id});
      if (status === "submitted" && notify) {
        await tx.insert(notifications).values({id:randomUUID(),userId:user.id,title:"Application submitted",
          body:`Your application for ${program.title} has been sent for review.`});
        const reviewers = await applicationReviewers(tx);
        if (reviewers.length) await tx.insert(notifications).values(reviewers.map(reviewer => ({
          id:randomUUID(),userId:reviewer.id,title:"Application ready for review",body:`An applicant submitted an application for ${program.title}.`,
        })));
      }
    } else {
      if (!id) throw new HttpError(403,"Only applicants can create applications.");
      if (formalAdmissions) {
        await tx.execute(sql`SELECT id FROM applications WHERE id=${id} FOR UPDATE`);
        const result=await tx.execute<{managed:boolean}>(sql`SELECT EXISTS(SELECT 1 FROM admission_cases WHERE application_id=${id}) AS managed`);
        if ((result as {rows:{managed:boolean}[]}).rows[0].managed) throw new HttpError(409,"Use the formal admissions workspace to review this application.");
      }
      const status = body.status;
      if (status !== "approved" && status !== "declined") throw new HttpError(400,"Choose an approval decision.");
      const [updated] = await tx.update(applications).set({status,updatedAt:new Date()})
        .where(and(eq(applications.id,id),eq(applications.status,"submitted"))).returning({applicantId:applications.applicantId});
      if (!updated) throw new HttpError(409,"This application is unavailable for review.");
      if (notify) await tx.insert(notifications).values({id:randomUUID(),userId:updated.applicantId,title:`Application ${status}`,
        body:"The admissions team has recorded a decision. Open your applications to view the updated status."});
    }
    const [item] = await tx.select(applicationFields).from(applications)
      .innerJoin(users,eq(users.id,applications.applicantId)).innerJoin(content,eq(content.slug,applications.programSlug))
      .where(eq(applications.id,applicationId));
    await tx.insert(audit).values({id:randomUUID(),actorId:user.id,action:`application.${item.status}`,resourceId:applicationId});
    return item;
  });
}

