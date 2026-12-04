import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { occursInOverlap } from "./academic-slot-conflicts";
import { lockAcademicSemesters } from "./academic-timetable";
import { database } from "./db";
import { field, HttpError, uuid } from "./http";
import { decisionField, idField, learningRows, recordLearningAudit, type LearningTransaction } from "./erp-learning-db";
import { erpNotice } from "./erp-workflows";

type Semester = {id:string; title:string; startsOn:string; endsOn:string; opensAt:string|null; closesAt:string|null; creditLimit:string; registrationOpen:boolean; ended:boolean};
type Student = {id:string; programId:string|null; startsOn:string|null; status:string};
type Section = {id:string; courseCode:string; title:string; credits:string; sectionCode:string; capacity:number|null;
  enrolled:number; teacher:string|null; inProgram:boolean; missingPrerequisites:string[]; currentStatus:string|null};
type RequestKind = "add"|"drop"|"special";
type RegistrationRequest = {id:string; studentId:string; sectionId:string; kind:RequestKind; status:string; semesterId:string};

const termColumns=sql`s.id,s.title,s.starts_on::text AS "startsOn",s.ends_on::text AS "endsOn",
  s.registration_opens_at::text AS "opensAt",s.registration_closes_at::text AS "closesAt",s.credit_limit::text AS "creditLimit",
  COALESCE(now() BETWEEN s.registration_opens_at AND s.registration_closes_at,false) AS "registrationOpen",
  s.ends_on < (now() AT TIME ZONE 'Asia/Dhaka')::date AS ended`;
const sectionIdsSql=(ids:string[])=>sql`SELECT value::uuid FROM jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb)`;

function findStudent(db:Parameters<typeof learningRows<Student>>[0],id:string,lock=false) {
  return learningRows<Student>(db,sql`SELECT s.user_id AS id,s.program_id AS "programId",a.starts_on::text AS "startsOn",s.status
    FROM students s LEFT JOIN semesters a ON a.id=s.semester_id WHERE s.user_id=${id} ${lock?sql`FOR UPDATE OF s`:sql``}`);
}

function listSections(db:Parameters<typeof learningRows<Section>>[0],semesterId:string,student:Student|undefined,ids?:string[]) {
  return learningRows<Section>(db,sql`WITH term AS (SELECT starts_on FROM semesters WHERE id=${semesterId}),
    latest AS (SELECT id FROM curricula WHERE program_id=${student?.programId ?? null} AND status='approved'
      AND (effective_on IS NULL OR effective_on<=(SELECT starts_on FROM term)) ORDER BY version DESC LIMIT 1)
    SELECT section.id,course.code AS "courseCode",course.title,course.credits::text,section.section_code AS "sectionCode",section.capacity,
      count(*) FILTER(WHERE enrollment.status='enrolled')::int AS enrolled,teacher.name AS teacher,
      EXISTS(SELECT 1 FROM curriculum_courses membership JOIN latest ON latest.id=membership.curriculum_id
        WHERE membership.course_code=course.code) AS "inProgram",
      ARRAY(SELECT prerequisite.prerequisite_code FROM course_prerequisites prerequisite
        WHERE prerequisite.course_code=course.code AND NOT EXISTS (
          SELECT 1 FROM enrollments history JOIN course_sections completed ON completed.id=history.section_id
          JOIN semesters earlier ON earlier.id=completed.semester_id
          WHERE history.student_id=${student?.id ?? null} AND history.status='completed' AND completed.course_code=prerequisite.prerequisite_code
            AND COALESCE((to_jsonb(history)->>'final_grade_points')::numeric,1)>0
            AND earlier.ends_on < (SELECT starts_on FROM term)) ORDER BY prerequisite.prerequisite_code) AS "missingPrerequisites",
      MAX(enrollment.status) FILTER(WHERE enrollment.student_id=${student?.id ?? null}) AS "currentStatus"
    FROM course_sections section JOIN courses course ON course.code=section.course_code LEFT JOIN users teacher ON teacher.id=section.teacher_id
    LEFT JOIN enrollments enrollment ON enrollment.section_id=section.id
    WHERE section.semester_id=${semesterId} AND course.status='active' ${ids?sql`AND section.id IN (${sectionIdsSql(ids)})`:sql``}
    GROUP BY section.id,course.code,teacher.name ORDER BY course.code,section.section_code LIMIT 500`);
}

export async function registrationWorkspace(userId:string,officer:boolean,requestedSemester:string|null) {
  if (requestedSemester) uuid(requestedSemester);
  const db=await database();
  const [student]=officer?[]:await findStudent(db,userId);
  if (!officer&&!student) throw new HttpError(404,"A student record is required for course registration.");
  const semesters=await learningRows<Semester>(db,sql`SELECT ${termColumns} FROM semesters s ORDER BY "registrationOpen" DESC,s.starts_on DESC LIMIT 200`);
  if (requestedSemester&&!semesters.some(item=>item.id===requestedSemester)) throw new HttpError(404,"Semester not found.");
  const term=semesters.find(item=>item.id===requestedSemester) ?? semesters.find(item=>!item.ended) ?? semesters[0];
  const sections=term ? (await listSections(db,term.id,student)).filter(section=>officer||section.inProgram) : [];
  const requests=await learningRows(db,sql`SELECT approval.id,approval.status,approval.created_at AS "createdAt",request.kind,
    request.reason,section.section_code AS "sectionCode",section.course_code AS "courseCode",person.name AS "studentName",s.title AS semester
    FROM registration_requests request JOIN administrative_approvals approval ON approval.id=request.approval_id
    JOIN course_sections section ON section.id=request.section_id JOIN semesters s ON s.id=section.semester_id
    JOIN users person ON person.id=request.student_id
    WHERE ${officer?sql`true`:sql`request.student_id=${userId}`}
    ORDER BY (approval.status='pending') DESC,approval.created_at DESC LIMIT 250`);
  const history=await learningRows(db,sql`SELECT e.id,e.enrolled_at AS "enrolledAt",e.status,course.title,course.credits::text,
    section.section_code AS "sectionCode",section.course_code AS "courseCode",section.semester_id AS "semesterId",s.title AS semester,
    section.id AS "sectionId",person.name AS "studentName",COALESCE((SELECT json_agg(json_build_object('action',event.action,'date',event.changed_at)
      ORDER BY event.changed_at) FROM enrollment_changes event WHERE event.enrollment_id=e.id),'[]'::json) AS changes
    FROM enrollments e JOIN course_sections section ON section.id=e.section_id JOIN courses course ON course.code=section.course_code
    JOIN semesters s ON s.id=section.semester_id JOIN users person ON person.id=e.student_id
    WHERE ${officer?(term?sql`s.id=${term.id}`:sql`false`):sql`e.student_id=${userId}`}
    ORDER BY e.enrolled_at DESC,e.id LIMIT 500`);
  return {semesters,term:term??null,sections,requests,history,student:student??null};
}

async function lockSemester(tx:LearningTransaction,semesterId:string) {
  await lockAcademicSemesters(tx,semesterId);
  const [term]=await learningRows<Semester>(tx,sql`SELECT ${termColumns} FROM semesters s WHERE s.id=${semesterId}`);
  if (!term) throw new HttpError(404,"The semester does not exist.");
  if (term.ended) throw new HttpError(409,"This semester has ended.");
  return term;
}

async function lockStudent(tx:LearningTransaction,userId:string,term:Semester) {
  const [student]=await findStudent(tx,userId,true);
  if (!student||student.status!=="active"||!student.programId) throw new HttpError(409,"An active student record with an academic program is required.");
  if (student.startsOn && term.startsOn < student.startsOn) throw new HttpError(409,"This semester precedes the student's admission.");
  return student;
}

async function protectSchedule(tx:LearningTransaction,studentId:string,semesterId:string,ids:string[]) {
  const [conflict]=await learningRows<{id:string}>(tx,sql`SELECT chosen.id FROM class_schedules chosen
    JOIN class_schedules occupied ON occupied.weekday=chosen.weekday AND occupied.starts_at<chosen.ends_at AND occupied.ends_at>chosen.starts_at
      AND occupied.section_id<>chosen.section_id JOIN course_sections occupied_section ON occupied_section.id=occupied.section_id
    JOIN semesters existing ON existing.id=occupied_section.semester_id
    JOIN semesters desired ON desired.id=${semesterId}
    WHERE chosen.section_id IN (${sectionIdsSql(ids)})
      AND ${occursInOverlap(sql`chosen.weekday`,sql`greatest(existing.starts_on,desired.starts_on)`,sql`least(existing.ends_on,desired.ends_on)`)}
      AND (occupied.section_id IN (${sectionIdsSql(ids)}) OR EXISTS (
      SELECT 1 FROM enrollments e WHERE e.section_id=occupied.section_id AND e.student_id=${studentId} AND e.status='enrolled')) LIMIT 1`);
  if (conflict) throw new HttpError(409,"The selected sections conflict with a class timetable.");
}

async function enroll(tx:LearningTransaction,semester:Semester,student:Student,ids:string[],actorId:string,action:"register"|"add"|"special",approvalId?:string) {
  if (action==="register"&&!semester.registrationOpen) throw new HttpError(409,"Registration is currently closed for this semester.");
  await tx.execute(sql`LOCK TABLE course_prerequisites IN SHARE MODE`);
  const sections=await listSections(tx,semester.id,student,ids);
  if (sections.length!==ids.length||sections.some(section=>!section.inProgram)) throw new HttpError(400,"Choose active sections in the student's approved curriculum.");
  if (new Set(sections.map(section=>section.courseCode)).size!==sections.length) throw new HttpError(409,"Select only one section per course.");
  const existing=await learningRows<{courseCode:string; credits:string}>(tx,sql`SELECT section.course_code AS "courseCode",course.credits::text
    FROM enrollments e JOIN course_sections section ON section.id=e.section_id JOIN courses course ON course.code=section.course_code
    WHERE e.student_id=${student.id} AND section.semester_id=${semester.id} AND e.status IN ('enrolled','completed')`);
  const existingCodes=new Set(existing.map(item=>item.courseCode));
  if (sections.some(section=>existingCodes.has(section.courseCode))) throw new HttpError(409,"The student already has a registration for this course in the semester.");
  for (const section of sections) {
    if (section.missingPrerequisites.length) throw new HttpError(409,`Complete prerequisites for ${section.courseCode}: ${section.missingPrerequisites.join(", ")}.`);
    if (section.capacity!==null&&section.enrolled>=section.capacity) throw new HttpError(409,`Section ${section.courseCode} ${section.sectionCode} is full.`);
  }
  const credits=[...existing,...sections].reduce((total,item)=>total+Math.round(Number(item.credits)*10),0);
  if (credits>Math.round(Number(semester.creditLimit)*10)) throw new HttpError(409,`Registration exceeds the ${Number(semester.creditLimit)} credit limit.`);
  await protectSchedule(tx,student.id,semester.id,ids);
  const result=[];
  for (const section of sections) {
    const [entry]=await learningRows<{id:string; sectionId:string}>(tx,sql`INSERT INTO enrollments(id,student_id,section_id,status)
      VALUES (${randomUUID()},${student.id},${section.id},'enrolled') ON CONFLICT(student_id,section_id) DO UPDATE SET status='enrolled',enrolled_at=now()
      WHERE enrollments.status='withdrawn' RETURNING id,section_id AS "sectionId"`);
    if (!entry) throw new HttpError(409,"A section is already registered.");
    await tx.execute(sql`INSERT INTO enrollment_changes(id,enrollment_id,actor_id,action,approval_id) VALUES (${randomUUID()},${entry.id},${actorId},${action},${approvalId??null})`);
    await recordLearningAudit(tx,actorId,`registration.${action}`,entry.id);
    result.push(entry);
  }
  return result;
}

export async function submitCourseRegistration(userId:string,body:Record<string,unknown>) {
  const semesterId=idField(body,"semesterId");
  if (!Array.isArray(body.sectionIds)||!body.sectionIds.length||body.sectionIds.length>24||body.sectionIds.some(id=>typeof id!=="string")) {
    throw new HttpError(400,"Select between 1 and 24 sections.");
  }
  const ids=body.sectionIds.map(id=>uuid(id));
  if (new Set(ids).size!==ids.length) throw new HttpError(400,"Select each section once.");
  return (await database()).transaction(async tx=>{
    const semester=await lockSemester(tx,semesterId);
    const student=await lockStudent(tx,userId,semester);
    const result=await enroll(tx,semester,student,ids,userId,"register");
    await erpNotice(tx,userId,"Course registration confirmed",`Your registration for ${semester.title} was recorded.`);
    return result;
  });
}

export async function requestRegistration(userId:string,body:Record<string,unknown>) {
  const sectionId=idField(body,"sectionId"),kind=body.kind;
  if (kind!=="add"&&kind!=="drop"&&kind!=="special") throw new HttpError(400,"Choose add, drop or special registration.");
  const reason=field(body,"reason",700,4);
  return (await database()).transaction(async tx=>{
    const [section]=await learningRows<{semesterId:string}>(tx,sql`SELECT semester_id AS "semesterId" FROM course_sections WHERE id=${sectionId}`);
    if (!section) throw new HttpError(404,"Section not found.");
    const semester=await lockSemester(tx,section.semesterId);
    const student=await lockStudent(tx,userId,semester);
    if (kind==="drop") {
      const [active]=await learningRows(tx,sql`SELECT id FROM enrollments WHERE student_id=${userId} AND section_id=${sectionId} AND status='enrolled'`);
      if (!active) throw new HttpError(409,"Only active registrations can be dropped.");
    } else {
      const [candidate]=await listSections(tx,semester.id,student,[sectionId]);
      if (!candidate?.inProgram) throw new HttpError(400,"Choose a section in your approved curriculum.");
    }
    const [pending]=await learningRows(tx,sql`SELECT a.id FROM registration_requests request JOIN administrative_approvals a ON a.id=request.approval_id
      WHERE request.student_id=${userId} AND request.section_id=${sectionId} AND a.status='pending'`);
    if (pending) throw new HttpError(409,"You already have a pending request for this section.");
    const id=randomUUID();
    await tx.execute(sql`INSERT INTO administrative_approvals(id,requested_by,action,resource_id,status) VALUES (${id},${userId},${`registration-${kind}`},${sectionId},'pending')`);
    await tx.execute(sql`INSERT INTO registration_requests(approval_id,student_id,section_id,kind,reason) VALUES (${id},${userId},${sectionId},${kind},${reason})`);
    await recordLearningAudit(tx,userId,`registration.request-${kind}`,id);
    return {id};
  });
}

export async function decideRegistration(officerId:string,body:Record<string,unknown>) {
  const id=idField(body,"id"),decision=decisionField(body);
  return (await database()).transaction(async tx=>{
    const [request]=await learningRows<RegistrationRequest>(tx,sql`SELECT approval.id,approval.status,request.student_id AS "studentId",request.kind,
      request.section_id AS "sectionId",section.semester_id AS "semesterId" FROM registration_requests request JOIN administrative_approvals approval ON approval.id=request.approval_id
      JOIN course_sections section ON section.id=request.section_id WHERE approval.id=${id} FOR UPDATE OF approval`);
    if (!request) throw new HttpError(404,"Registration request not found.");
    if (request.status!=="pending") throw new HttpError(409,"A decision has already been recorded.");
    if (request.studentId===officerId) throw new HttpError(403,"Another academic officer must review this request.");
    if (decision==="approved") {
      const semester=await lockSemester(tx,request.semesterId);
      const student=await lockStudent(tx,request.studentId,semester);
      if (request.kind==="drop") {
        const [entry]=await learningRows<{id:string}>(tx,sql`UPDATE enrollments SET status='withdrawn'
          WHERE student_id=${student.id} AND section_id=${request.sectionId} AND status='enrolled' RETURNING id`);
        if (!entry) throw new HttpError(409,"The section is no longer actively registered.");
        await tx.execute(sql`INSERT INTO enrollment_changes(id,enrollment_id,actor_id,action,approval_id) VALUES (${randomUUID()},${entry.id},${officerId},'drop',${id})`);
      } else {
        await enroll(tx,semester,student,[request.sectionId],officerId,request.kind,id);
      }
    }
    await tx.execute(sql`UPDATE administrative_approvals SET status=${decision},decided_by=${officerId},decided_at=now() WHERE id=${id}`);
    await recordLearningAudit(tx,officerId,`registration.${decision}`,id);
    await erpNotice(tx,request.studentId,"Registration request decided",`Your ${request.kind} request was ${decision}.`);
    return {id,status:decision};
  });
}
