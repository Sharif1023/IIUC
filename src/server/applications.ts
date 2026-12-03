import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { database } from "./db";
import type { User } from "./auth";
import { applications, audit, content, notifications, users } from "./schema";
import { universitySettings } from "./schema-institution";
import { field, HttpError, uuid } from "./http";

export const applicationRoles = ["applicant","admin","superadmin"] as const;
const applicationFields = {
  id:applications.id, applicantId:applications.applicantId, applicantName:users.name,
  programSlug:applications.programSlug, programTitle:content.title, statement:applications.statement,
  status:applications.status, createdAt:applications.createdAt, updatedAt:applications.updatedAt,
};
export async function listApplications(user:User) {
  const db = await database();
  // Admissions staff only receive submitted applications and their decisions.
  const scope = user.role === "applicant" ? eq(applications.applicantId,user.id) : ne(applications.status,"draft");
  return db.select(applicationFields).from(applications)
    .innerJoin(users,eq(users.id,applications.applicantId)).innerJoin(content,eq(content.slug,applications.programSlug))
    .where(scope).orderBy(desc(applications.updatedAt));
}

export async function writeApplication(user:User,body:Record<string,unknown>,id?:string) {
  if (id) uuid(id);
  const db = await database();
  const applicationId = id || randomUUID();
  return db.transaction(async tx => {
    const [setting] = await tx.select({value:universitySettings.value}).from(universitySettings).limit(1);
    const notify = setting?.value.notificationsEnabled !== false;
    if (user.role === "applicant") {
      const [previous] = id ? await tx.select().from(applications)
        .where(and(eq(applications.id,id),eq(applications.applicantId,user.id))).for("update") : [];
      if (id && !previous) throw new HttpError(404,"Application not found.");
      if (previous && previous.status !== "draft") throw new HttpError(409,"Submitted applications cannot be edited.");
      const data = {...previous,...body};
      const programSlug = field(data,"programSlug",120);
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
        const reviewers = await tx.select({id:users.id}).from(users).where(inArray(users.role,["admin","superadmin"]));
        if (reviewers.length) await tx.insert(notifications).values(reviewers.map(reviewer => ({
          id:randomUUID(),userId:reviewer.id,title:"Application ready for review",body:`An applicant submitted an application for ${program.title}.`,
        })));
      }
    } else {
      if (!id || !["admin","superadmin"].includes(user.role)) throw new HttpError(403,"Only applicants can create applications.");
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

