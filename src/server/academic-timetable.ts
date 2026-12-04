import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { database } from "./db";
import { field, HttpError, uuid } from "./http";
import {
  academicCode, academicId, academicNumber, academicRows, departmentScope, optionalAcademicId,
  recordAcademicChange, requireAcademicManager, type AcademicInput, type AcademicReader, type AcademicScope, type AcademicTransaction,
} from "./academic-access";
import { matchingClassConflict, occursInOverlap } from "./academic-slot-conflicts";

export async function lockAcademicSemesters(tx:AcademicTransaction, semesterId:string) {
  const rows = await academicRows<{id:string}>(tx,sql`
    SELECT term.id FROM semesters term JOIN semesters selected ON selected.id=${semesterId}
      AND term.starts_on<=selected.ends_on AND term.ends_on>=selected.starts_on
    ORDER BY term.id FOR UPDATE OF term
  `);
  if (!rows.some(row=>row.id===semesterId)) throw new HttpError(404,"Semester not found.");
}

function academicTime(body:AcademicInput,key:string) {
  const time = field(body,key,5);
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new HttpError(400,"Use a valid time in hours and minutes.");
  return time;
}

function slotTime(body:AcademicInput) {
  const weekday = academicNumber(body,"weekday",1,7);
  const startsAt = academicTime(body,"startsAt");
  const endsAt = academicTime(body,"endsAt");
  if (endsAt<=startsAt) throw new HttpError(400,"The ending time must be after the starting time.");
  return {weekday,startsAt,endsAt};
}

async function assignedSection(reader:AcademicReader,scope:AcademicScope,sectionId:string) {
  const [item] = await academicRows<{id:string;semesterId:string;teacherId:string|null;capacity:number|null}>(reader,sql`
    SELECT s.id,s.semester_id AS "semesterId",s.teacher_id AS "teacherId",s.capacity FROM course_sections s
    JOIN courses c ON c.code=s.course_code LEFT JOIN departments d ON d.id=c.department_id
    WHERE s.id=${sectionId} AND ${departmentScope(scope,sql`d.id`,sql`d.faculty_id`)}
  `);
  if (!item) throw new HttpError(404,"Section unavailable in your academic scope.");
  return item;
}

export async function saveAcademicSection(scope:AcademicScope,body:AcademicInput) {
  requireAcademicManager(scope);
  const id = optionalAcademicId(body,"id");
  const teacherId = optionalAcademicId(body,"teacherId");
  const capacity = academicNumber(body,"capacity",1,5000);
  return (await database()).transaction(async tx=>{
    const existing = id ? await assignedSection(tx,scope,id) : null;
    const semesterId = existing?.semesterId ?? academicId(body,"semesterId");
    const sectionId = id ?? randomUUID();
    await lockAcademicSemesters(tx,semesterId);
    if (teacherId) {
      const [teacher] = await academicRows(tx,sql`
        SELECT e.user_id FROM employees e LEFT JOIN departments d ON d.id=e.department_id
        WHERE e.user_id=${teacherId} AND e.status='active' AND ${departmentScope(scope,sql`d.id`,sql`coalesce(e.faculty_id,d.faculty_id)`)}
          AND EXISTS(SELECT 1 FROM identity_user_roles r JOIN identity_role_permissions p ON p.role_code=r.role_code
            WHERE r.user_id=e.user_id AND p.permission_code='teaching.manage')
      `);
      if (!teacher) throw new HttpError(400,"Choose an active teacher in your academic scope.");
    }
    if (!existing) {
      const courseCode=academicCode(body,"courseCode");
      const sectionCode=academicCode(body,"sectionCode");
      const [course]=await academicRows(tx,sql`SELECT c.code FROM courses c LEFT JOIN departments d ON d.id=c.department_id
        WHERE c.code=${courseCode} AND c.status='active' AND ${departmentScope(scope,sql`d.id`,sql`d.faculty_id`)}`);
      if (!course) throw new HttpError(404,"Active course unavailable in your academic scope.");
      await tx.execute(sql`INSERT INTO course_sections(id,semester_id,course_code,section_code,teacher_id,capacity)
        VALUES (${sectionId},${semesterId},${courseCode},${sectionCode},${teacherId},${capacity})`);
    } else {
      await tx.execute(sql`SELECT r.id FROM classrooms r WHERE EXISTS(SELECT 1 FROM class_schedules a
        WHERE a.classroom_id=r.id AND a.section_id=${id}) ORDER BY r.id FOR SHARE`);
      const minimum=sql`greatest(selected.starts_on,other_term.starts_on)`;
      const maximum=sql`least(selected.ends_on,other_term.ends_on)`;
      const [checks]=await academicRows<{enrolled:number;roomConflict:boolean;teacherConflict:boolean}>(tx,sql`
        SELECT (SELECT count(*)::int FROM enrollments WHERE section_id=${id} AND status='enrolled') AS enrolled,
          EXISTS(SELECT 1 FROM class_schedules a JOIN classrooms r ON r.id=a.classroom_id WHERE a.section_id=${id} AND r.capacity<${capacity}) AS "roomConflict",
          EXISTS(SELECT 1 FROM class_schedules a JOIN class_schedules b ON b.weekday=a.weekday AND b.starts_at<a.ends_at AND b.ends_at>a.starts_at
            JOIN course_sections other ON other.id=b.section_id JOIN semesters other_term ON other_term.id=other.semester_id
            JOIN semesters selected ON selected.id=${semesterId} WHERE a.section_id=${id} AND b.section_id<>${id}
              AND other.teacher_id=${teacherId}::uuid AND ${occursInOverlap(sql`a.weekday`,minimum,maximum)}) AS "teacherConflict"
      `);
      if (checks.enrolled>capacity) throw new HttpError(409,"Capacity cannot be lower than active enrollment.");
      if (checks.roomConflict) throw new HttpError(409,"An assigned classroom cannot hold this section capacity.");
      if (checks.teacherConflict) throw new HttpError(409,"This teacher already has a class during an assigned section time.");
      await tx.execute(sql`UPDATE course_sections SET teacher_id=${teacherId},capacity=${capacity} WHERE id=${id}`);
    }
    await recordAcademicChange(tx,scope,existing?"section-update":"section-create",sectionId);
    return {id:sectionId};
  });
}

export async function saveAcademicSchedule(scope:AcademicScope,body:AcademicInput) {
  requireAcademicManager(scope);
  const id = optionalAcademicId(body,"id");
  const sectionId = academicId(body,"sectionId");
  const scheduleId = id ?? randomUUID();
  return (await database()).transaction(async tx=>{
    const original = await assignedSection(tx,scope,sectionId);
    await lockAcademicSemesters(tx,original.semesterId);
    const section = await assignedSection(tx,scope,sectionId);
    if (id) {
      const [existing]=await academicRows(tx,sql`SELECT id FROM class_schedules WHERE id=${id} AND section_id=${sectionId}`);
      if (!existing) throw new HttpError(404,"Class meeting not found.");
    }
    if (body.action==="remove") {
      if (!id) throw new HttpError(400,"Choose a class meeting to remove.");
      await tx.execute(sql`DELETE FROM class_schedules WHERE id=${id} AND section_id=${sectionId}`);
      await recordAcademicChange(tx,scope,"schedule-remove",id);
      return {id};
    }
    const classroomId = academicId(body,"classroomId");
    const {weekday,startsAt,endsAt} = slotTime(body);
    const [room] = await academicRows<{campusId:string;code:string;capacity:number}>(tx,sql`
      SELECT campus_id AS "campusId",code,capacity FROM classrooms WHERE id=${classroomId} AND active FOR SHARE
    `);
    if (!room) throw new HttpError(404,"Active classroom not found.");
    if (section.capacity!==null && room.capacity<section.capacity) throw new HttpError(409,"This classroom is too small for the section capacity.");

    const [conflict] = await academicRows<{reason:string}>(tx,matchingClassConflict({id,sectionId,semesterId:section.semesterId,
      teacherId:section.teacherId,classroomId,campusId:room.campusId,roomCode:room.code,weekday,startsAt,endsAt}));
    if (conflict?.reason) throw new HttpError(409,conflict.reason);
    if (id) await tx.execute(sql`UPDATE class_schedules SET classroom_id=${classroomId},campus_id=${room.campusId},
      room=${room.code},weekday=${weekday},starts_at=${startsAt},ends_at=${endsAt} WHERE id=${id}`);
    else await tx.execute(sql`INSERT INTO class_schedules(id,section_id,classroom_id,campus_id,room,weekday,starts_at,ends_at)
      VALUES (${scheduleId},${sectionId},${classroomId},${room.campusId},${room.code},${weekday},${startsAt},${endsAt})`);
    await recordAcademicChange(tx,scope,id?"schedule-update":"schedule-create",scheduleId);
    return {id:scheduleId};
  });
}

export async function academicTimetable(scope:AcademicScope,params:URLSearchParams) {
  const semesterId=params.get("semester") || null;
  const departmentId=params.get("department") || null;
  if (semesterId) uuid(semesterId);
  if (departmentId) uuid(departmentId);
  const db=await database();
  const selected=sql`(${semesterId}::uuid IS NULL OR s.semester_id=${semesterId}::uuid)
    AND (${departmentId}::uuid IS NULL OR d.id=${departmentId}::uuid)`;
  const accessible=sql`(${departmentScope(scope,sql`d.id`,sql`d.faculty_id`)}
    OR (${scope.teacher} AND s.teacher_id=${scope.userId})
    OR (${scope.student} AND EXISTS(SELECT 1 FROM enrollments own WHERE own.section_id=s.id AND own.student_id=${scope.userId} AND own.status='enrolled'))) `;
  return {
    items:await academicRows(db,sql`
      SELECT slot.id,s.id AS "sectionId",s.section_code AS "sectionCode",s.semester_id AS "semesterId",term.title AS semester,
        c.code AS "courseCode",c.title AS course,slot.weekday,substring(slot.starts_at::text,1,5) AS "startsAt",
        substring(slot.ends_at::text,1,5) AS "endsAt",coalesce(r.name,slot.room) AS room,slot.classroom_id AS "classroomId",
        teacher.name AS teacher,dc.title AS department
      FROM class_schedules slot JOIN course_sections s ON s.id=slot.section_id JOIN semesters term ON term.id=s.semester_id
      JOIN courses c ON c.code=s.course_code LEFT JOIN departments d ON d.id=c.department_id LEFT JOIN content_items dc ON dc.id=d.id
      LEFT JOIN classrooms r ON r.id=slot.classroom_id LEFT JOIN users teacher ON teacher.id=s.teacher_id
      WHERE ${selected} AND ${accessible} ORDER BY term.starts_on DESC,slot.weekday,slot.starts_at,c.code LIMIT 600
    `),
    sections:await academicRows(db,sql`
      SELECT s.id,s.section_code AS "sectionCode",s.semester_id AS "semesterId",term.title AS semester,c.code AS "courseCode",c.title AS course,
        c.credits,teacher.name AS teacher,dc.title AS department
      FROM course_sections s JOIN semesters term ON term.id=s.semester_id JOIN courses c ON c.code=s.course_code
      LEFT JOIN departments d ON d.id=c.department_id LEFT JOIN content_items dc ON dc.id=d.id LEFT JOIN users teacher ON teacher.id=s.teacher_id
      WHERE ${selected} AND ${accessible} ORDER BY term.starts_on DESC,c.code,s.section_code LIMIT 300
    `),
  };
}

export async function academicClassrooms(scope:AcademicScope,params:URLSearchParams) {
  requireAcademicManager(scope);
  const semesterId=params.get("semester");
  let available=sql`r.active`;
  if (semesterId) {
    uuid(semesterId);
    const {weekday,startsAt,endsAt}=slotTime(Object.fromEntries(params));
    const db=await database();
    const [semester]=await academicRows(db,sql`SELECT id FROM semesters WHERE id=${semesterId}`);
    if (!semester) throw new HttpError(404,"Semester not found.");
    available=sql`r.active AND NOT EXISTS(SELECT 1 FROM class_schedules slots JOIN course_sections s ON s.id=slots.section_id
      JOIN semesters t ON t.id=s.semester_id JOIN semesters selected ON selected.id=${semesterId}
      WHERE slots.weekday=${weekday} AND slots.starts_at<${endsAt}::time AND slots.ends_at>${startsAt}::time
      AND (slots.classroom_id=r.id OR (slots.classroom_id IS NULL AND slots.campus_id=r.campus_id AND lower(slots.room)=lower(r.code)))
      AND ${occursInOverlap(sql`slots.weekday`,sql`greatest(t.starts_on,selected.starts_on)`,sql`least(t.ends_on,selected.ends_on)`)})`;
  }
  return {items:await academicRows(await database(),sql`
    SELECT r.id,r.code,r.name,r.capacity,r.active,r.campus_id AS "campusId",c.name AS campus,(${available}) AS available
    FROM classrooms r JOIN campuses c ON c.id=r.campus_id ORDER BY c.name,r.code LIMIT 300
  `)};
}

export async function saveAcademicClassroom(scope:AcademicScope,body:AcademicInput) {
  requireAcademicManager(scope,true);
  const id=optionalAcademicId(body,"id");
  const classroomId=id ?? randomUUID();
  const capacity=academicNumber(body,"capacity",1,10000);
  const active=body.active===undefined ? true : body.active;
  if (typeof active!=="boolean") throw new HttpError(400,"Choose a valid classroom status.");
  const name=field(body,"name",120);
  return (await database()).transaction(async tx=>{
    if (id) {
      const [room]=await academicRows(tx,sql`SELECT id FROM classrooms WHERE id=${id} FOR UPDATE`);
      if (!room) throw new HttpError(404,"Classroom not found.");
      const [conflict]=await academicRows(tx,sql`SELECT 1 FROM class_schedules a JOIN course_sections s ON s.id=a.section_id
        JOIN semesters t ON t.id=s.semester_id WHERE a.classroom_id=${id} AND t.ends_on>=current_date AND s.capacity>${capacity} LIMIT 1`);
      if (conflict) throw new HttpError(409,"An assigned section needs more seats than this capacity.");
      await tx.execute(sql`UPDATE classrooms SET name=${name},capacity=${capacity},active=${active} WHERE id=${id}`);
    } else {
      const campusId=academicId(body,"campusId"),code=academicCode(body);
      const [campus]=await academicRows(tx,sql`SELECT id FROM campuses WHERE id=${campusId}`);
      if (!campus) throw new HttpError(404,"Campus not found.");
      await tx.execute(sql`INSERT INTO classrooms(id,campus_id,code,name,capacity,active) VALUES (${classroomId},${campusId},${code},${name},${capacity},${active})`);
    }
    await recordAcademicChange(tx,scope,id?"classroom-update":"classroom-create",classroomId);
    return {id:classroomId};
  });
}
