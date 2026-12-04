import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { database } from "./db";
import { field, HttpError, uuid } from "./http";
import { decisionField, idField, learningRows, recordLearningAudit, type LearningTransaction } from "./erp-learning-db";
import { erpNotice } from "./erp-workflows";

const statuses=["present","absent","late","excused"] as const;
type Presence=(typeof statuses)[number];
type Session={id:string; sectionId:string; date:string; sessionNumber:number; status:"open"|"submitted"|"approved"; teacherPresence:Presence|null; teacherId:string|null};
type AttendanceAccess={userId:string; officer:boolean; teacher:boolean; student:boolean; department:boolean; faculty:boolean};
type RosterEntry={enrollmentId:string; name:string; studentNumber:string|null; status:Presence|null};
type AttendanceRequest={id:string; status:string; sessionId:string; action:string; enrollmentId:string|null; proposed:Presence|null; studentId:string|null; requestedBy:string};
const sessionColumns=sql`session.id,session.section_id AS "sectionId",session.held_on::text AS date,session.session_number AS "sessionNumber",
  session.status,session.teacher_presence AS "teacherPresence",section.teacher_id AS "teacherId"`;

function presence(input:unknown) {
  if (!statuses.includes(input as Presence)) throw new HttpError(400,"Choose present, absent, late or excused.");
  return input as Presence;
}
function sessionDate(body:Record<string,unknown>) {
  const value=field(body,"date",10,10);
  const date=new Date(value+"T00:00:00Z");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value) {
    throw new HttpError(400,"Enter a valid session date.");
  }
  return value;
}

export function attendanceAccess(userId:string,permissions:readonly string[]):AttendanceAccess {
  const access={userId,officer:permissions.includes("academic.manage"),teacher:permissions.includes("teaching.manage"),
    student:permissions.includes("student.self"),department:permissions.includes("academic.department"),faculty:permissions.includes("academic.faculty")};
  if (!access.officer&&!access.teacher&&!access.student&&!access.department&&!access.faculty) throw new HttpError(403,"Your role does not have access to attendance.");
  return access;
}

function staffScope(access:AttendanceAccess) {
  return sql`(${access.officer} OR (${access.teacher} AND section.teacher_id=${access.userId}) OR EXISTS (SELECT 1 FROM employees responsible
    WHERE responsible.user_id=${access.userId} AND responsible.status='active' AND (
      (${access.department} AND responsible.department_id=course.department_id) OR
      (${access.faculty} AND COALESCE(responsible.faculty_id,(SELECT own_department.faculty_id FROM departments own_department WHERE own_department.id=responsible.department_id))
        =(SELECT department.faculty_id FROM departments department WHERE department.id=course.department_id)))))`;
}

export async function attendanceWorkspace(access:AttendanceAccess,semesterId:string|null,month:string|null) {
  if (semesterId) uuid(semesterId);
  if (month&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new HttpError(400,"Choose a valid month.");
  const db=await database();
  const semesters=await learningRows<{id:string;title:string;threshold:string}>(db,sql`SELECT id,title,attendance_threshold::text AS threshold FROM semesters ORDER BY starts_on DESC LIMIT 200`);
  if (semesterId&&!semesters.some(item=>item.id===semesterId)) throw new HttpError(404,"Semester not found.");
  const term=semesterId ?? semesters[0]?.id ?? null;
  const notTerm=sql`(${term}::uuid IS NULL OR section.semester_id=${term})`;
  const scope=staffScope(access);
  const sections=await learningRows(db,sql`SELECT section.id,section.course_code AS "courseCode",course.title,section.section_code AS "sectionCode",
      ${access.teacher} AND section.teacher_id=${access.userId} AS "canRecord"
    FROM course_sections section JOIN courses course ON course.code=section.course_code WHERE ${notTerm} AND ${scope}
    ORDER BY section.course_code,section.section_code LIMIT 500`);
  const sessions=await learningRows(db,sql`SELECT ${sessionColumns},section.course_code AS "courseCode",section.section_code AS "sectionCode",
      person.name AS "teacherName",${access.teacher} AND section.teacher_id=${access.userId} AS "canRecord"
    FROM attendance_sessions session JOIN course_sections section ON section.id=session.section_id
    JOIN courses course ON course.code=section.course_code LEFT JOIN users person ON person.id=section.teacher_id
    WHERE ${notTerm} AND ${scope} ${month?sql`AND to_char(session.held_on,'YYYY-MM')=${month}`:sql``}
    ORDER BY session.held_on DESC,session.session_number DESC LIMIT 500`);
  const marks=await learningRows(db,sql`SELECT entry.enrollment_id AS "enrollmentId",session.id AS "sessionId",session.held_on::text AS date,
      session.session_number AS "sessionNumber",section.course_code AS "courseCode",section.section_code AS "sectionCode",entry.status,person.name AS "studentName",
      ((${access.teacher} AND section.teacher_id=${access.userId}) OR (${access.student} AND e.student_id=${access.userId})) AS "canCorrect"
    FROM attendance_entries entry JOIN attendance_sessions session ON session.id=entry.session_id
    JOIN enrollments e ON e.id=entry.enrollment_id JOIN users person ON person.id=e.student_id
    JOIN course_sections section ON section.id=e.section_id JOIN courses course ON course.code=section.course_code
    WHERE session.status='approved' AND ${notTerm} AND (${scope} OR (${access.student} AND e.student_id=${access.userId}))
      ${month?sql`AND to_char(session.held_on,'YYYY-MM')=${month}`:sql``}
    ORDER BY session.held_on DESC,section.course_code,session.session_number DESC,person.name LIMIT 1000`);
  const statistics=await learningRows(db,sql`SELECT e.id AS "enrollmentId",section.course_code AS "courseCode",section.section_code AS "sectionCode",
      person.name AS "studentName",count(*) FILTER(WHERE entry.status IN ('present','late'))::int AS present,
      count(*) FILTER(WHERE entry.status<>'excused')::int AS required,
      (100.0*count(*) FILTER(WHERE entry.status IN ('present','late')) / NULLIF(count(*) FILTER(WHERE entry.status<>'excused'),0))::numeric(5,2)::text AS percentage
    FROM attendance_entries entry JOIN attendance_sessions session ON session.id=entry.session_id
    JOIN enrollments e ON e.id=entry.enrollment_id JOIN users person ON person.id=e.student_id
    JOIN course_sections section ON section.id=e.section_id JOIN courses course ON course.code=section.course_code
    WHERE session.status='approved' AND ${notTerm} AND (${scope} OR (${access.student} AND e.student_id=${access.userId}))
      ${month?sql`AND to_char(session.held_on,'YYYY-MM')=${month}`:sql``}
    GROUP BY e.id,section.id,person.id ORDER BY section.course_code,section.section_code,person.name LIMIT 1000`);
  const requests=await learningRows(db,sql`SELECT approval.id,approval.status,approval.action,approval.created_at AS "createdAt",
      request.reason,request.proposed_status AS "proposedStatus",session.held_on::text AS date,section.course_code AS "courseCode",
      requester.name AS "requesterName"
    FROM attendance_requests request JOIN administrative_approvals approval ON approval.id=request.approval_id
    JOIN attendance_sessions session ON session.id=request.session_id JOIN course_sections section ON section.id=session.section_id
    JOIN courses course ON course.code=section.course_code JOIN users requester ON requester.id=approval.requested_by
    WHERE ${notTerm} AND (${scope} OR approval.requested_by=${access.userId})
    ORDER BY (approval.status='pending') DESC,approval.created_at DESC LIMIT 250`);
  return {semesters,semesterId:term,threshold:semesters.find(row=>row.id===term)?.threshold??null,sections,sessions,marks,statistics,requests};
}

export async function createAttendanceSession(access:AttendanceAccess,body:Record<string,unknown>) {
  const sectionId=idField(body,"sectionId"),date=sessionDate(body);
  return (await database()).transaction(async tx=>{
    const [section]=await learningRows<{teacherId:string;dateAllowed:boolean}>(tx,sql`SELECT section.teacher_id AS "teacherId",
      (${date}::date BETWEEN term.starts_on AND term.ends_on AND ${date}::date <= (now() AT TIME ZONE 'Asia/Dhaka')::date) AS "dateAllowed"
      FROM course_sections section JOIN semesters term ON term.id=section.semester_id WHERE section.id=${sectionId} FOR UPDATE OF section`);
    if (!section) throw new HttpError(404,"Section not found.");
    if (!access.teacher||section.teacherId!==access.userId) throw new HttpError(403,"Only the assigned instructor can create class sessions.");
    if (!section.dateAllowed) throw new HttpError(400,"Choose a current or past date within the semester.");
    const id=randomUUID();
    const [session]=await learningRows<Session>(tx,sql`INSERT INTO attendance_sessions(id,section_id,held_on,session_number,created_by,status)
      VALUES (${id},${sectionId},${date}::date,(SELECT COALESCE(MAX(session_number),0)+1 FROM attendance_sessions WHERE section_id=${sectionId} AND held_on=${date}::date),${access.userId},'open')
      RETURNING id,section_id AS "sectionId",held_on::text AS date,session_number AS "sessionNumber",status,teacher_presence AS "teacherPresence"`);
    await recordLearningAudit(tx,access.userId,"attendance.session-create",id);
    return session;
  });
}

async function findSession(db:Parameters<typeof learningRows<Session>>[0],id:string,lock=false) {
  const [session]=await learningRows<Session>(db,sql`SELECT ${sessionColumns} FROM attendance_sessions session JOIN course_sections section ON section.id=session.section_id
    WHERE session.id=${id} ${lock?sql`FOR UPDATE OF session, section`:sql``}`);
  if (!session) throw new HttpError(404,"Attendance session not found.");
  return session;
}

function listRoster(db:Parameters<typeof learningRows<RosterEntry>>[0],session:Session) {
  return learningRows<RosterEntry>(db,sql`SELECT e.id AS "enrollmentId",person.name,student.student_number AS "studentNumber",entry.status
    FROM enrollments e JOIN students student ON student.user_id=e.student_id JOIN users person ON person.id=e.student_id
    LEFT JOIN attendance_entries entry ON entry.enrollment_id=e.id AND entry.session_id=${session.id}
    WHERE e.section_id=${session.sectionId} AND (entry.status IS NOT NULL OR (e.status IN ('enrolled','completed') AND (e.enrolled_at AT TIME ZONE 'Asia/Dhaka')::date<=${session.date}::date))
    ORDER BY person.name,e.id`);
}

function ensureInstructor(access:AttendanceAccess,session:Session) {
  if (!access.teacher||session.teacherId!==access.userId) throw new HttpError(403,"Only the assigned instructor can record attendance for this section.");
}

export async function attendanceRoster(access:AttendanceAccess,id:string|null) {
  if (!id) throw new HttpError(400,"Choose an attendance session.");
  uuid(id);
  const db=await database();
  const session=await findSession(db,id);
  const [visible]=await learningRows(db,sql`SELECT section.id FROM course_sections section JOIN courses course ON course.code=section.course_code
    WHERE section.id=${session.sectionId} AND ${staffScope(access)}`);
  if (!visible) throw new HttpError(403,"Your role cannot access the session roster.");
  const roster=await listRoster(db,session);
  const history=await learningRows(db,sql`SELECT changes.id,changes.enrollment_id AS "enrollmentId",changes.previous_status AS "previousStatus",
      changes.next_status AS "nextStatus",changes.changed_at AS "changedAt",person.name AS actor
      FROM attendance_changes changes JOIN users person ON person.id=changes.actor_id
      WHERE changes.session_id=${id} ORDER BY changes.changed_at DESC,changes.id LIMIT 500`);
  return {session,roster,history,canRecord:access.teacher&&session.teacherId===access.userId&&session.status==="open"};
}

async function recordAttendanceChange(tx:LearningTransaction,sessionId:string,actorId:string,previous:Presence|null,next:Presence,enrollmentId:string|null,approvalId?:string) {
  await tx.execute(sql`INSERT INTO attendance_changes(id,session_id,enrollment_id,actor_id,previous_status,next_status,approval_id)
    VALUES (${randomUUID()},${sessionId},${enrollmentId},${actorId},${previous},${next},${approvalId??null})`);
}

export async function saveAttendanceRoster(access:AttendanceAccess,body:Record<string,unknown>) {
  const id=idField(body,"sessionId"),teacherPresence=body.teacherPresence===undefined?undefined:presence(body.teacherPresence);
  if (!Array.isArray(body.marks)) throw new HttpError(400,"Provide the attendance marks to save.");
  const marks=body.marks.map((mark:unknown)=>{
    if (typeof mark!=="object"||mark===null||Array.isArray(mark)) throw new HttpError(400,"Provide a valid attendance mark.");
    const input=mark as Record<string,unknown>;
    return {enrollmentId:idField(input,"enrollmentId"),status:presence(input.status)};
  });
  if ((!marks.length&&teacherPresence===undefined)||new Set(marks.map(mark=>mark.enrollmentId)).size!==marks.length) throw new HttpError(400,"Record attendance once per student.");
  return (await database()).transaction(async tx=>{
    const session=await findSession(tx,id,true);
    ensureInstructor(access,session);
    if (session.status!=="open") throw new HttpError(409,"A submitted session requires a correction request.");
    const roster=new Map((await listRoster(tx,session)).map(row=>[row.enrollmentId,row.status]));
    for(const mark of marks) {
      const previous=roster.get(mark.enrollmentId);
      if (previous===undefined) throw new HttpError(400,"The student is outside this session roster.");
      if (previous===mark.status) continue;
      await tx.execute(sql`INSERT INTO attendance_session_marks(enrollment_id,session_id,status,recorded_by) VALUES (${mark.enrollmentId},${id},${mark.status},${access.userId})
        ON CONFLICT(enrollment_id,session_id) DO UPDATE SET status=excluded.status,recorded_by=excluded.recorded_by`);
      await recordAttendanceChange(tx,id,access.userId,previous,mark.status,mark.enrollmentId);
    }
    if (teacherPresence!==undefined&&teacherPresence!==session.teacherPresence) {
      await tx.execute(sql`UPDATE attendance_sessions SET teacher_presence=${teacherPresence} WHERE id=${id}`);
      await recordAttendanceChange(tx,id,access.userId,session.teacherPresence,teacherPresence,null);
    }
    await recordLearningAudit(tx,access.userId,"attendance.recorded",id);
    return {id};
  });
}

export async function requestAttendance(access:AttendanceAccess,body:Record<string,unknown>) {
  const sessionId=idField(body,"sessionId"),kind=body.kind;
  if (kind!=="submit"&&kind!=="correction") throw new HttpError(400,"Choose an attendance submission or correction.");
  const enrollmentId=kind==="correction"?idField(body,"enrollmentId"):null;
  const proposed=kind==="correction"?presence(body.status):null;
  const reason=kind==="correction"?field(body,"reason",700,4):"Attendance submitted for approval";
  return (await database()).transaction(async tx=>{
    const session=await findSession(tx,sessionId,true);
    if (kind==="submit") {
      ensureInstructor(access,session);
      if (session.status!=="open") throw new HttpError(409,"The attendance session was already submitted.");
      const roster=await listRoster(tx,session);
      if (!session.teacherPresence||roster.some(row=>!row.status)) throw new HttpError(409,"Record attendance for the instructor and every student before submitting.");
      await tx.execute(sql`UPDATE attendance_sessions SET status='submitted' WHERE id=${sessionId}`);
    } else {
      if (session.status!=="approved") throw new HttpError(409,"Request corrections once the session is approved.");
      const [entry]=await learningRows<{studentId:string; status:Presence}>(tx,sql`SELECT e.student_id AS "studentId",entry.status
        FROM attendance_entries entry JOIN enrollments e ON e.id=entry.enrollment_id WHERE entry.session_id=${sessionId} AND entry.enrollment_id=${enrollmentId}`);
      if (!entry) throw new HttpError(404,"Attendance mark not found.");
      if ((!access.teacher||session.teacherId!==access.userId)&&(!access.student||entry.studentId!==access.userId)) throw new HttpError(403,"Your role cannot request a correction for this mark.");
      if (entry.status===proposed) throw new HttpError(400,"Choose a different attendance status.");
      const [pending]=await learningRows(tx,sql`SELECT a.id FROM administrative_approvals a JOIN attendance_requests r ON r.approval_id=a.id
        WHERE a.status='pending' AND r.session_id=${sessionId} AND r.enrollment_id=${enrollmentId}`);
      if (pending) throw new HttpError(409,"A correction is already under review.");
    }
    const id=randomUUID();
    await tx.execute(sql`INSERT INTO administrative_approvals(id,requested_by,action,resource_id,status) VALUES (${id},${access.userId},${`attendance-${kind}`},${sessionId},'pending')`);
    await tx.execute(sql`INSERT INTO attendance_requests(approval_id,session_id,enrollment_id,proposed_status,reason)
      VALUES (${id},${sessionId},${enrollmentId},${proposed},${reason})`);
    await recordLearningAudit(tx,access.userId,`attendance.request-${kind}`,id);
    return {id};
  });
}

async function refreshAttendanceAlert(tx:LearningTransaction,enrollmentId:string) {
  const [enrollment]=await learningRows<{studentId:string; courseCode:string; threshold:string}>(tx,sql`SELECT e.student_id AS "studentId",section.course_code AS "courseCode",
    semester.attendance_threshold::text AS threshold FROM enrollments e JOIN course_sections section ON section.id=e.section_id
    JOIN semesters semester ON semester.id=section.semester_id WHERE e.id=${enrollmentId} FOR UPDATE OF e`);
  if (!enrollment) return;
  const [summary]=await learningRows<{present:number; required:number}>(tx,sql`SELECT count(*) FILTER(WHERE entry.status IN ('present','late'))::int AS present,
    count(*) FILTER(WHERE entry.status<>'excused')::int AS required FROM attendance_entries entry JOIN attendance_sessions session ON session.id=entry.session_id
    WHERE entry.enrollment_id=${enrollmentId} AND session.status='approved'`);
  const active=summary.required>0&&100*summary.present<Number(enrollment.threshold)*summary.required;
  const [prior]=await learningRows<{active:boolean}>(tx,sql`SELECT active FROM attendance_alerts WHERE enrollment_id=${enrollmentId}`);
  await tx.execute(sql`INSERT INTO attendance_alerts(enrollment_id,active) VALUES (${enrollmentId},${active})
    ON CONFLICT(enrollment_id) DO UPDATE SET active=excluded.active,checked_at=now()`);
  if (active&&!prior?.active) await erpNotice(tx,enrollment.studentId,"Attendance below threshold",
    `Your approved attendance in ${enrollment.courseCode} is ${Math.round(100*summary.present/summary.required)}%. The current threshold is ${Number(enrollment.threshold)}%.`);
}

export async function decideAttendance(access:AttendanceAccess,body:Record<string,unknown>) {
  if (!access.officer) throw new HttpError(403,"Only academic officers can decide attendance requests.");
  const id=idField(body,"id"),decision=decisionField(body);
  return (await database()).transaction(async tx=>{
    const [request]=await learningRows<AttendanceRequest>(tx,sql`SELECT a.id,a.status,a.action,a.requested_by AS "requestedBy",r.session_id AS "sessionId",
      r.enrollment_id AS "enrollmentId",r.proposed_status AS proposed,e.student_id AS "studentId"
      FROM attendance_requests r JOIN administrative_approvals a ON a.id=r.approval_id LEFT JOIN enrollments e ON e.id=r.enrollment_id
      WHERE a.id=${id} FOR UPDATE OF a`);
    if (!request) throw new HttpError(404,"Attendance request not found.");
    if (request.status!=="pending") throw new HttpError(409,"A decision has already been recorded.");
    if (request.requestedBy===access.userId) throw new HttpError(403,"Another academic officer must review this request.");
    const session=await findSession(tx,request.sessionId,true);
    if (request.action==="attendance-submit") {
      if (session.status!=="submitted") throw new HttpError(409,"The attendance session is no longer awaiting review.");
      await tx.execute(sql`UPDATE attendance_sessions SET status=${decision==="approved"?"approved":"open"} WHERE id=${session.id}`);
      if (decision==="approved") {
        const ids=await learningRows<{id:string}>(tx,sql`SELECT enrollment_id AS id FROM attendance_entries WHERE session_id=${session.id} ORDER BY enrollment_id`);
        for (const row of ids) await refreshAttendanceAlert(tx,row.id);
      }
    } else if (decision==="approved"&&request.enrollmentId&&request.proposed) {
      const [entry]=await learningRows<{status:Presence;legacy:boolean}>(tx,sql`SELECT status,legacy FROM attendance_entries WHERE enrollment_id=${request.enrollmentId} AND session_id=${session.id}`);
      if (!entry||session.status!=="approved") throw new HttpError(409,"The attendance mark is no longer available for correction.");
      if (entry.legacy) {
        await tx.execute(sql`UPDATE attendance SET status=${request.proposed} WHERE enrollment_id=${request.enrollmentId} AND attended_on=${session.date}::date`);
      } else {
        await tx.execute(sql`UPDATE attendance_session_marks SET status=${request.proposed} WHERE enrollment_id=${request.enrollmentId} AND session_id=${session.id}`);
      }
      await recordAttendanceChange(tx,session.id,access.userId,entry.status,request.proposed,request.enrollmentId,id);
      await refreshAttendanceAlert(tx,request.enrollmentId);
    }
    await tx.execute(sql`UPDATE administrative_approvals SET status=${decision},decided_by=${access.userId},decided_at=now() WHERE id=${id}`);
    await recordLearningAudit(tx,access.userId,`attendance.${decision}`,id);
    await erpNotice(tx,request.requestedBy,"Attendance request decided",`Your attendance request was ${decision}.`);
    if (request.studentId&&request.studentId!==request.requestedBy) await erpNotice(tx,request.studentId,"Attendance correction decided",`An attendance correction for your record was ${decision}.`);
    return {id,status:decision};
  });
}

export async function updateAttendanceThreshold(access:AttendanceAccess,body:Record<string,unknown>) {
  if (!access.officer) throw new HttpError(403,"Only academic officers can set an attendance threshold.");
  const semesterId=idField(body,"semesterId"),percentage=body.percentage;
  if (typeof percentage!=="number"||!Number.isFinite(percentage)||percentage<0||percentage>100) throw new HttpError(400,"Choose a percentage between 0 and 100.");
  return (await database()).transaction(async tx=>{
    const [term]=await learningRows<{id:string}>(tx,sql`UPDATE semesters SET attendance_threshold=${percentage} WHERE id=${semesterId} RETURNING id`);
    if (!term) throw new HttpError(404,"Semester not found.");
    await recordLearningAudit(tx,access.userId,"attendance.threshold-updated",semesterId);
    return term;
  });
}
