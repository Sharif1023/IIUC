import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import type { User } from "./auth";
import { safeHttpsUrl } from "./cms-values";
import { database } from "./db";
import { erpRows,requireAcademicManager,type ErpAccess,type ErpTransaction } from "./erp-scope";
import { erpNotice } from "./erp-workflows";
import { field,HttpError,uuid } from "./http";
import { audit } from "./schema";

const teachingScope=(user:User,access:ErpAccess)=>sql`(${access.manage} OR (${access.teaching} AND cs.teacher_id=${user.id}
  AND EXISTS(SELECT 1 FROM employees e WHERE e.user_id=${user.id} AND e.status='active')))`;

async function lockSection(tx:ErpTransaction,user:User,access:ErpAccess,id:string) {
  const [section]=await erpRows(tx,sql`SELECT cs.id FROM course_sections cs WHERE cs.id=${id} AND ${teachingScope(user,access)} FOR UPDATE`);
  if (!section) throw new HttpError(404,"Assigned section not found.");
}

export async function teachingWorkspace(user:User,access:ErpAccess,sectionId:string|null) {
  if (!access.teaching&&!access.manage) throw new HttpError(403,"Teaching access is required.");
  const db=await database();
  const permitted=teachingScope(user,access);
  const sections=await erpRows<{id:string;code:string;course:string;section:string;semester:string;students:number}>(db,sql`
    SELECT cs.id,c.code,c.title AS course,cs.section_code AS section,sem.title AS semester,
      (SELECT count(*)::int FROM enrollments e WHERE e.section_id=cs.id AND e.status='enrolled') AS students
    FROM course_sections cs JOIN courses c ON c.code=cs.course_code JOIN semesters sem ON sem.id=cs.semester_id
    WHERE ${permitted} ORDER BY sem.starts_on DESC,c.code,cs.section_code LIMIT 300`);
  if (!sectionId) return {sections,roster:[],resources:[],exams:[],marks:[],submissions:[]};
  uuid(sectionId);
  if (!sections.some(row=>row.id===sectionId)) throw new HttpError(404,"Assigned section not found.");
  const occurs=sql`cs.id=${sectionId} AND ${permitted}`;
  const [roster,resources,exams,marks,submissions]=await Promise.all([
    erpRows(db,sql`SELECT e.id,u.name,s.student_number AS "studentNumber",e.status,e.final_grade_points::text AS points
      FROM enrollments e JOIN students s ON s.user_id=e.student_id JOIN users u ON u.id=e.student_id
      JOIN course_sections cs ON cs.id=e.section_id WHERE ${occurs} ORDER BY u.name LIMIT 500`),
    erpRows(db,sql`SELECT r.id,r.kind,r.title,r.instructions,r.resource_url AS "resourceUrl",r.due_at AS "dueAt" FROM teaching_resources r
      JOIN course_sections cs ON cs.id=r.section_id WHERE ${occurs} ORDER BY r.created_at DESC LIMIT 200`),
    erpRows(db,sql`SELECT x.id,x.name,x.starts_at AS "startsAt",x.maximum::text FROM examinations x
      JOIN course_sections cs ON cs.id=x.section_id WHERE ${occurs} ORDER BY x.starts_at LIMIT 150`),
    erpRows(db,sql`SELECT r.examination_id AS "examId",r.enrollment_id AS "enrollmentId",r.mark::text,r.released_at AS "releasedAt"
      FROM results r JOIN examinations x ON x.id=r.examination_id JOIN course_sections cs ON cs.id=x.section_id
      WHERE ${occurs} LIMIT 2000`),
    erpRows(db,sql`SELECT a.resource_id AS "resourceId",a.enrollment_id AS "enrollmentId",r.title,u.name,a.body,a.submitted_at AS "submittedAt"
      FROM assignment_submissions a JOIN teaching_resources r ON r.id=a.resource_id JOIN course_sections cs ON cs.id=r.section_id
      JOIN enrollments e ON e.id=a.enrollment_id JOIN users u ON u.id=e.student_id WHERE ${occurs} ORDER BY a.submitted_at DESC LIMIT 250`),
  ]);
  return {sections,roster,resources,exams,marks,submissions};
}

export async function learningResources(user:User,access:ErpAccess) {
  if (!access.self) throw new HttpError(403,"Student workspace access is required.");
  const items=await erpRows(await database(),sql`SELECT r.id,r.title,r.kind,r.instructions,r.resource_url AS "resourceUrl",
    r.due_at AS "dueAt",cs.course_code AS "courseCode",a.body AS submission,a.submitted_at AS "submittedAt",
    (e.status='enrolled' AND (r.due_at IS NULL OR r.due_at>=now())) AS "canSubmit"
    FROM enrollments e JOIN course_sections cs ON cs.id=e.section_id JOIN teaching_resources r ON r.section_id=cs.id
    LEFT JOIN assignment_submissions a ON a.resource_id=r.id AND a.enrollment_id=e.id
    WHERE e.student_id=${user.id} AND e.status<>'withdrawn' ORDER BY r.due_at NULLS LAST LIMIT 300`);
  return {items};
}

export async function submitLearningAssignment(user:User,access:ErpAccess,body:Record<string,unknown>) {
  if (!access.self) throw new HttpError(403,"Student workspace access is required.");
  const id=uuid(field(body,"resourceId",36));
  const answer=field(body,"answer",12000,3);
  await (await database()).transaction(async tx=>{
    const [assignment]=await erpRows<{enrollmentId:string;open:boolean}>(tx,sql`
      SELECT e.id AS "enrollmentId",(r.due_at IS NULL OR r.due_at>=now()) AS open
      FROM teaching_resources r JOIN enrollments e ON e.section_id=r.section_id
      WHERE r.id=${id} AND r.kind='assignment' AND e.student_id=${user.id} AND e.status='enrolled' FOR UPDATE OF r,e`);
    if (!assignment) throw new HttpError(404,"Assignment not found in your registered courses.");
    if (!assignment.open) throw new HttpError(409,"This assignment is closed.");
    await tx.execute(sql`INSERT INTO assignment_submissions(resource_id,enrollment_id,body) VALUES (${id},${assignment.enrollmentId},${answer})
      ON CONFLICT(resource_id,enrollment_id) DO UPDATE SET body=excluded.body,submitted_at=now()`);
    await tx.insert(audit).values({id:randomUUID(),actorId:user.id,action:"assignment.submit",resourceId:id});
  });
  return {id};
}

function instant(value:unknown) {
  if (value===null||value===undefined||value==="") return null;
  if (typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.test(value)||!Number.isFinite(Date.parse(value))) {
    throw new HttpError(400,"Provide a valid date and timezone.");
  }
  return new Date(value).toISOString();
}

function score(body:Record<string,unknown>,key:string,min:number,max:number) {
  const value=typeof body[key]==="number"?body[key]:Number(field(body,key,14));
  if (!Number.isFinite(value)||value<min||value>max||Math.round(value*100)/100!==value) throw new HttpError(400,`Enter ${key} from ${min} to ${max}.`);
  return value;
}

export async function saveTeachingResource(user:User,access:ErpAccess,body:Record<string,unknown>) {
  const section=uuid(field(body,"sectionId",36));
  const id=body.id?uuid(field(body,"id",36)):randomUUID();
  const kind=field(body,"kind",16);
  if (kind!=="assignment"&&kind!=="material") throw new HttpError(400,"Choose a material or assignment.");
  const title=field(body,"title",160),instructions=field(body,"instructions",12000);
  const url=body.resourceUrl?field(body,"resourceUrl",1500):null;
  if (url&&!safeHttpsUrl(url)&&!/^\/documents\/[a-zA-Z0-9._-]+$/.test(url)) throw new HttpError(400,"Use a secure link or an existing university document.");
  const due=instant(body.dueAt);
  await (await database()).transaction(async tx=>{
    await lockSection(tx,user,access,section);
    if (body.id) {
      const [changed]=await erpRows(tx,sql`UPDATE teaching_resources SET title=${title},instructions=${instructions},resource_url=${url},due_at=${due}
        WHERE id=${id} AND section_id=${section} AND kind=${kind} RETURNING id`);
      if (!changed) throw new HttpError(404,"Teaching resource not found.");
    } else await tx.execute(sql`INSERT INTO teaching_resources(id,section_id,kind,title,instructions,resource_url,due_at,created_by)
      VALUES (${id},${section},${kind},${title},${instructions},${url},${due},${user.id})`);
    await tx.insert(audit).values({id:randomUUID(),actorId:user.id,action:"teaching.resource-save",resourceId:id});
  });
  return {id};
}

export async function saveAssessment(user:User,access:ErpAccess,body:Record<string,unknown>) {
  const section=uuid(field(body,"sectionId",36)),action=field(body,"action",24);
  return (await database()).transaction(async tx=>{
    await lockSection(tx,user,access,section);
    let resourceId:string;
    if (action==="create-exam") {
      resourceId=randomUUID();
      await tx.execute(sql`INSERT INTO examinations(id,section_id,name,starts_at,maximum)
        VALUES (${resourceId},${section},${field(body,"name",120)},${instant(body.startsAt)},${score(body,"maximum",0.01,999999)})`);
    } else {
      const enrollment=uuid(field(body,"enrollmentId",36));
      const [record]=await erpRows<{studentId:string;gradeReleasedAt:string|null}>(tx,sql`SELECT student_id AS "studentId",grade_released_at AS "gradeReleasedAt"
        FROM enrollments WHERE id=${enrollment} AND section_id=${section} AND status<>'withdrawn' FOR UPDATE`);
      if (!record) throw new HttpError(404,"Student registration not found.");
      if (action==="release-grade") {
        requireAcademicManager(access);
        if (record.gradeReleasedAt) throw new HttpError(409,"The final grade has already been released.");
        await tx.execute(sql`UPDATE enrollments SET status='completed',final_grade_points=${score(body,"gradePoints",0,4)},
          grade_released_at=now(),grade_recorded_by=${user.id} WHERE id=${enrollment}`);
        await erpNotice(tx,record.studentId,"Final grade available","Open your student records to see the released grade.");
        resourceId=enrollment;
      } else {
        const exam=uuid(field(body,"examId",36));
        const [assessment]=await erpRows<{maximum:string}>(tx,sql`SELECT maximum::text FROM examinations WHERE id=${exam} AND section_id=${section} FOR UPDATE`);
        if (!assessment) throw new HttpError(404,"Assessment not found.");
        if (action==="record-mark") {
          const [changed]=await erpRows(tx,sql`INSERT INTO results(examination_id,enrollment_id,mark) VALUES (${exam},${enrollment},${score(body,"mark",0,Number(assessment.maximum))})
            ON CONFLICT(examination_id,enrollment_id) DO UPDATE SET mark=excluded.mark WHERE results.released_at IS NULL RETURNING mark`);
          if (!changed) throw new HttpError(409,"Released marks require a correction request.");
        } else if (action==="release-mark") {
          requireAcademicManager(access);
          const [changed]=await erpRows(tx,sql`UPDATE results SET released_at=now()
            WHERE examination_id=${exam} AND enrollment_id=${enrollment} AND released_at IS NULL AND mark IS NOT NULL RETURNING mark`);
          if (!changed) throw new HttpError(409,"Record an unreleased mark first.");
          await erpNotice(tx,record.studentId,"Assessment result available","Open your student records to see the released result.");
        } else throw new HttpError(400,"Choose an assessment action.");
        resourceId=exam;
      }
    }
    await tx.insert(audit).values({id:randomUUID(),actorId:user.id,action:`teaching.${action}`,resourceId});
    return {id:resourceId};
  });
}
