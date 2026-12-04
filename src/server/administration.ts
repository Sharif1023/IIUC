import { asc, count, desc, eq, inArray, sql } from "drizzle-orm";
import { synchronizePublicationSchedule } from "./cms-schedule";
import { database } from "./db";
import { applications, audit, content, notifications, users } from "./schema";
import { HttpError } from "./http";
import type { User } from "./auth";
import { publicationWorkflows } from "./schema-content";

type Totals = {
  students:number; employees:number; faculties:number; departments:number; programs:number;
  pendingApprovals:number; courses:number; semesters:number; sections:number; enrollments:number;
  transactions:number; postedCreditsCents:string|number; postedDebitsCents:string|number;
};

export async function auditLog(options: { page?:string|null; action?:string|null } = {}) {
  const db=await database();
  const number=Number(options.page||1);
  const page=Number.isSafeInteger(number)&&number>0&&number<=10000?number:1;
  const action=options.action?.trim();
  if (action && action.length>100) throw new HttpError(400,"The audit action is too long.");
  const where=action?eq(audit.action,action):undefined;
  const [items, totals]=await Promise.all([
    db.select({
      id:audit.id,action:audit.action,resourceId:audit.resourceId,actorName:users.name,createdAt:audit.createdAt,
    }).from(audit).innerJoin(users,eq(users.id,audit.actorId)).where(where)
      .orderBy(desc(audit.createdAt),asc(audit.id)).limit(30).offset((page-1)*30),
    db.select({total:count()}).from(audit).where(where),
  ]);
  return {items,total:totals[0].total,page};
}

export async function administrationDashboard(user:User,permissions:string[]) {
  await synchronizePublicationSchedule();
  const db=await database();
  const finance=permissions.includes("finance.manage")||permissions.includes("finance.transactions");
  const admissions=permissions.includes("admissions.read")||permissions.includes("admissions.review");
  const editorial=permissions.some(permission=>["cms.review","cms.approve","cms.publish"].includes(permission));
  const recent=permissions.includes("audit.read");
  const [query,metrics,notices,notificationRows,activity,publicationQueue]=await Promise.all([
    db.execute(sql`SELECT
      (SELECT count(*)::int FROM students WHERE status='active') AS students,
      (SELECT count(*)::int FROM employees WHERE status='active') AS employees,
      (SELECT count(*)::int FROM faculties f JOIN content_items c ON c.id=f.id WHERE c.published) AS faculties,
      (SELECT count(*)::int FROM departments d JOIN content_items c ON c.id=d.id WHERE c.published) AS departments,
      (SELECT count(*)::int FROM academic_programs p JOIN content_items c ON c.id=p.id WHERE c.published) AS programs,
      CASE WHEN ${permissions.includes("institution.manage")} THEN (SELECT count(*)::int FROM administrative_approvals WHERE status='pending') ELSE 0 END AS "pendingApprovals",
      (SELECT count(*)::int FROM courses) AS courses,
      (SELECT count(*)::int FROM semesters) AS semesters,
      (SELECT count(*)::int FROM course_sections) AS sections,
      (SELECT count(*)::int FROM enrollments WHERE status='enrolled') AS enrollments,
      CASE WHEN ${finance} THEN (SELECT count(*)::int FROM financial_transactions WHERE posted_at IS NOT NULL AND currency='BDT') ELSE 0 END AS transactions,
      CASE WHEN ${finance} THEN (SELECT coalesce(sum(minor_units),0) FROM financial_transactions WHERE posted_at IS NOT NULL AND currency='BDT' AND direction='credit') ELSE 0 END AS "postedCreditsCents",
      CASE WHEN ${finance} THEN (SELECT coalesce(sum(minor_units),0) FROM financial_transactions WHERE posted_at IS NOT NULL AND currency='BDT' AND direction='debit') ELSE 0 END AS "postedDebitsCents"`),
    admissions?db.select({state:applications.status,total:count()}).from(applications).groupBy(applications.status):[],
    db.select({total:count()}).from(content).where(sql`${content.kind}='notice' AND ${content.published}`),
    db.select({id:notifications.id,title:notifications.title,body:notifications.body,read:notifications.read,createdAt:notifications.createdAt})
      .from(notifications).where(eq(notifications.userId,user.id)).orderBy(desc(notifications.createdAt)).limit(10),
    recent?db.select({id:audit.id,action:audit.action,actorName:users.name,createdAt:audit.createdAt})
      .from(audit).innerJoin(users,eq(users.id,audit.actorId)).orderBy(desc(audit.createdAt)).limit(10):[],
    editorial?db.select({total:count()}).from(publicationWorkflows)
      .where(inArray(publicationWorkflows.status,["review","approved"])):[],
  ]);
  const total=(query as {rows:Totals[]}).rows[0];
  return {
    metrics:{
      students:total.students,employees:total.employees,faculties:total.faculties,departments:total.departments,
      programs:total.programs,applications:metrics.reduce((sum,state)=>sum+state.total,0),
      pendingApprovals:total.pendingApprovals+(metrics.find(state=>state.state==="submitted")?.total||0)+(publicationQueue[0]?.total||0),
      publishedNotices:notices[0].total,
    },
    finance:{transactions:total.transactions,postedCreditsCents:Number(total.postedCreditsCents),postedDebitsCents:Number(total.postedDebitsCents),currency:"BDT"},
    academic:{courses:total.courses,semesters:total.semesters,sections:total.sections,enrollments:total.enrollments},
    activity,notifications:notificationRows,permissions,
    available:{finance,admissions,activity:recent,approvals:admissions||editorial||permissions.includes("institution.manage")},
  };
}

