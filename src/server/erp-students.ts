import { randomUUID } from "node:crypto";
import { eq,sql } from "drizzle-orm";
import type { User } from "./auth";
import { database } from "./db";
import { academicScope,erpAvailability,erpRows,requireAcademicManager,requireAcademicRead,type ErpAccess } from "./erp-scope";
import { emailField,field,HttpError,uuid } from "./http";
import { establishIdentity } from "./identity-store";
import { hashPassword } from "./password";
import { audit,users } from "./schema";

export const profileFields = ["phone","address","guardianName","guardianPhone","emergencyName","emergencyPhone","birthDate"] as const;
export type ProfileDetails = Partial<Record<typeof profileFields[number],string>>;

export function readProfile(body:Record<string,unknown>):ProfileDetails {
  const details:ProfileDetails={};
  for (const key of profileFields) {
    if (!Object.hasOwn(body,key)) continue;
    const value=field(body,key,key==="address"?300:100,0);
    if (key.endsWith("Phone") || key==="phone") {
      if (value && !/^\+?[\d() .-]{7,30}$/.test(value)) throw new HttpError(400,"Enter a valid contact number.");
    }
    if (key==="birthDate" && value) {
      const date=new Date(value+"T00:00:00Z");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(date.getTime()) || date.toISOString().slice(0,10)!==value || date>new Date()) {
        throw new HttpError(400,"Enter a valid date of birth.");
      }
    }
    details[key]=value;
  }
  if (!Object.keys(details).length) throw new HttpError(400,"Enter at least one profile change.");
  return details;
}

type Student = {
  id:string; name:string; email:string; studentNumber:string|null; status:string;
  program:string|null; programId:string|null; department:string|null; faculty:string|null;
  semester:string|null; semesterId:string|null; batch:string|null; batchId:string|null;
  admissionSessionId:string|null; applicationId:string|null;
};

const studentFrom=sql`FROM students s JOIN users u ON u.id=s.user_id
  LEFT JOIN academic_programs ap ON ap.id=s.program_id LEFT JOIN content_items p ON p.id=ap.id
  LEFT JOIN departments d ON d.id=ap.department_id LEFT JOIN content_items department ON department.id=d.id
  LEFT JOIN content_items faculty ON faculty.id=d.faculty_id
  LEFT JOIN academic_batches b ON b.id=s.batch_id LEFT JOIN semesters sem ON sem.id=s.semester_id`;
const studentColumns=sql`s.user_id AS id,u.name,u.email,s.student_number AS "studentNumber",s.status,
  p.title AS program,ap.id AS "programId",department.title AS department,faculty.title AS faculty,
  b.code AS batch,b.id AS "batchId",sem.title AS semester,sem.id AS "semesterId",
  s.admission_session_id AS "admissionSessionId",s.admission_application_id AS "applicationId"`;

export async function studentDirectory(access:ErpAccess,query:URLSearchParams,exportAll=false) {
  requireAcademicRead(access);
  const search=(query.get("q")||"").trim().slice(0,120);
  const programId=query.get("programId")||null;
  const batchId=query.get("batchId")||null;
  const semesterId=query.get("semesterId")||null;
  const status=query.get("status")||null;
  for (const id of [programId,batchId,semesterId]) if (id) uuid(id);
  if (status && !["active","leave","completed","withdrawn"].includes(status)) throw new HttpError(400,"Choose a valid student status.");
  const page=Math.min(10000,Math.max(1,Number(query.get("page"))||1));
  const where=sql`WHERE ${academicScope(access,sql`d.id`,sql`d.faculty_id`)}
    AND (${status}::text IS NULL OR s.status=${status}) AND (${programId}::uuid IS NULL OR ap.id=${programId}::uuid)
    AND (${batchId}::uuid IS NULL OR s.batch_id=${batchId}::uuid)
    AND (${semesterId}::uuid IS NULL OR s.semester_id=${semesterId}::uuid)
    AND (${search}='' OR strpos(lower(concat_ws(' ',u.name,u.email,s.student_number)),lower(${search}))>0)`;
  const db=await database();
  const [items,counts]=await Promise.all([
    erpRows<Student>(db,sql`SELECT ${studentColumns} ${studentFrom} ${where}
      ORDER BY u.name,s.user_id LIMIT ${exportAll?5001:30} OFFSET ${exportAll?0:(Math.trunc(page)-1)*30}`),
    erpRows<{total:number}>(db,sql`SELECT count(*)::int AS total ${studentFrom} ${where}`),
  ]);
  if (exportAll && items.length>5000) throw new HttpError(400,"Filter the directory to 5,000 students or fewer before exporting.");
  return {items,page:Math.trunc(page),total:counts[0].total};
}

export async function readStudent(user:User,access:ErpAccess,id:string) {
  uuid(id);
  const own=access.self && user.id===id;
  const db=await database();
  const [student]=await erpRows<Student>(db,sql`SELECT ${studentColumns} ${studentFrom}
    WHERE s.user_id=${id} AND (${own} OR ${academicScope(access,sql`d.id`,sql`d.faculty_id`)})`);
  if (!student) throw new HttpError(404,"Student record not found.");
  const privateData=own || access.manage;
  const {attendance}=await erpAvailability();
  const attendanceMarks=attendance ? sql`(SELECT entry.enrollment_id,entry.status FROM attendance_entries entry
    JOIN attendance_sessions session ON session.id=entry.session_id WHERE session.status='approved')` : sql`attendance`;
  const [profile,history,exams,fees,payments,scholarships,grades,library,calendar,gpa]=await Promise.all([
    privateData?erpRows<{details:ProfileDetails}>(db,sql`SELECT details FROM student_profiles WHERE student_id=${id}`):[],
    erpRows<{id:string;kind:string;title:string;detail:string;occurredOn:string;certificateReference:string|null}>(db,sql`
      SELECT id,kind,title,detail,occurred_on AS "occurredOn",certificate_reference AS "certificateReference"
      FROM student_official_records WHERE student_id=${id} AND (${access.manage} OR kind<>'disciplinary')
      ORDER BY occurred_on DESC,created_at DESC LIMIT 200`),
    erpRows<{id:string;name:string;code:string;startsAt:string|null;mark:string|null;maximum:string}>(db,sql`
      SELECT x.id,x.name,cs.course_code AS code,x.starts_at AS "startsAt",r.mark::text,x.maximum::text
      FROM enrollments e JOIN course_sections cs ON cs.id=e.section_id JOIN examinations x ON x.section_id=cs.id
      LEFT JOIN results r ON r.examination_id=x.id AND r.enrollment_id=e.id AND r.released_at IS NOT NULL
      WHERE e.student_id=${id} AND e.status<>'withdrawn' ORDER BY x.starts_at DESC NULLS LAST LIMIT 200`),
    privateData?erpRows<{id:string;code:string;minorUnits:string;currency:string}>(db,sql`
      SELECT id,code,minor_units::text AS "minorUnits",currency FROM fee_rules WHERE program_id=${student.programId}::uuid
      AND (semester_id IS NULL OR semester_id=${student.semesterId}::uuid) ORDER BY code`):[],
    privateData?erpRows<{id:string;reference:string;minorUnits:string;currency:string;direction:string;postedAt:string}>(db,sql`
      SELECT id,reference,minor_units::text AS "minorUnits",currency,direction,posted_at AS "postedAt"
      FROM financial_transactions WHERE user_id=${id} AND posted_at IS NOT NULL ORDER BY posted_at DESC LIMIT 200`):[],
    privateData?erpRows<{code:string;title:string;minorUnits:string;currency:string|null;semester:string}>(db,sql`
      SELECT sc.code,coalesce(c.title,sc.code) AS title,a.minor_units::text AS "minorUnits",sc.currency,sem.title AS semester
      FROM scholarship_awards a JOIN scholarships sc ON sc.id=a.scholarship_id JOIN semesters sem ON sem.id=a.semester_id
      LEFT JOIN content_items c ON c.id=sc.publication_id WHERE a.student_id=${id} ORDER BY sem.starts_on DESC`):[],
    erpRows<{id:string;code:string;course:string;section:string;semester:string;status:string;points:string|null;attendance:number|null}>(db,sql`
      SELECT e.id,c.code,c.title AS course,cs.section_code AS section,sem.title AS semester,e.status,
        CASE WHEN e.grade_released_at IS NOT NULL THEN e.final_grade_points::text END AS points,
        round(100.0*count(a.status) FILTER(WHERE a.status IN ('present','late'))/nullif(count(a.status) FILTER(WHERE a.status<>'excused'),0))::int AS attendance
      FROM enrollments e JOIN course_sections cs ON cs.id=e.section_id JOIN courses c ON c.code=cs.course_code
      JOIN semesters sem ON sem.id=cs.semester_id LEFT JOIN ${attendanceMarks} a ON a.enrollment_id=e.id WHERE e.student_id=${id}
      GROUP BY e.id,c.code,c.title,cs.section_code,sem.title,sem.starts_on ORDER BY sem.starts_on DESC,c.code LIMIT 300`),
    own?erpRows<{id:string;title:string;dueAt:string}>(db,sql`SELECT l.id,c.title,l.due_at AS "dueAt" FROM library_loans l
      JOIN library_copies copy ON copy.id=l.copy_id JOIN content_items c ON c.id=copy.publication_id
      WHERE l.user_id=${id} AND l.returned_at IS NULL ORDER BY l.due_at`):[],
    erpRows<{id:string;title:string;kind:string;startsAt:string}>(db,sql`
      SELECT id,title,kind,starts_at AS "startsAt" FROM academic_calendar_entries WHERE semester_id=${student.semesterId}::uuid
      ORDER BY starts_at LIMIT 100`),
    erpRows<{gpa:string|null;cgpa:string|null}>(db,sql`
      SELECT round(sum(c.credits*e.final_grade_points) FILTER (WHERE cs.semester_id=${student.semesterId}::uuid)
        /nullif(sum(c.credits) FILTER (WHERE cs.semester_id=${student.semesterId}::uuid),0),2)::text AS gpa,
        round(sum(c.credits*e.final_grade_points)/nullif(sum(c.credits),0),2)::text AS cgpa
      FROM enrollments e JOIN course_sections cs ON cs.id=e.section_id JOIN courses c ON c.code=cs.course_code
      WHERE e.student_id=${id} AND e.grade_released_at IS NOT NULL AND e.status='completed'`),
  ]);
  return {student,profile:profile[0]?.details||{},history,exams,fees,payments,scholarships,grades,library,calendar,...gpa[0]};
}

export async function registerStudents(user:User,access:ErpAccess,body:Record<string,unknown>) {
  requireAcademicManager(access);
  if (!Array.isArray(body.students) || body.students.length<1 || body.students.length>100) {
    throw new HttpError(400,"Provide between 1 and 100 student records.");
  }
  const forms=await Promise.all(body.students.map(async (raw:unknown)=>{
    if (!raw || typeof raw!=="object" || Array.isArray(raw)) throw new HttpError(400,"Provide a valid student record.");
    const input=raw as Record<string,unknown>;
    const password=input.password===undefined?null:await hashPassword(field(input,"password",128,12,false));
    return {email:emailField(input),name:field(input,"name",100),password,
      programId:uuid(field(input,"programId",36)),batchId:uuid(field(input,"batchId",36)),semesterId:uuid(field(input,"semesterId",36))};
  }));
  if (new Set(forms.map(item=>item.email)).size!==forms.length) throw new HttpError(400,"Each email may appear once per import.");
  return (await database()).transaction(async tx=>{
    const items=[];
    for (const form of forms.sort((a,b)=>a.email.localeCompare(b.email))) {
      const [academic]=await erpRows<{ok:boolean}>(tx,sql`SELECT true AS ok FROM academic_batches b
        JOIN semesters sem ON sem.session_id=b.session_id AND sem.id=${form.semesterId}
        WHERE b.id=${form.batchId} AND b.program_id=${form.programId}`);
      if (!academic) throw new HttpError(400,"The program, batch and semester must belong to the same academic intake.");
      let [account]=await tx.select({id:users.id,role:users.role}).from(users).where(eq(users.email,form.email)).for("update");
      if (!account) {
        if (!form.password) throw new HttpError(400,"A new university account needs an initial password.");
        [account]=await tx.insert(users).values({id:randomUUID(),name:form.name,email:form.email,passwordHash:form.password,role:"student"})
          .returning({id:users.id,role:users.role});
      }
      await establishIdentity(tx,account.id,account.role,form.password && account.role==="student"?null:new Date());
      await tx.execute(sql`INSERT INTO identity_user_roles(user_id,role_code,assigned_by) VALUES (${account.id},'student',${user.id}) ON CONFLICT DO NOTHING`);
      const [record]=await erpRows<{id:string;studentNumber:string}>(tx,sql`INSERT INTO students(user_id,student_number,program_id,batch_id,semester_id)
        VALUES (${account.id},allocate_student_number(),${form.programId},${form.batchId},${form.semesterId})
        ON CONFLICT(user_id) DO UPDATE SET student_number=coalesce(students.student_number,excluded.student_number),
          program_id=coalesce(students.program_id,excluded.program_id),batch_id=coalesce(students.batch_id,excluded.batch_id),
          semester_id=coalesce(students.semester_id,excluded.semester_id)
        WHERE (students.program_id IS NULL OR students.program_id=excluded.program_id)
          AND (students.batch_id IS NULL OR students.batch_id=excluded.batch_id)
          AND (students.semester_id IS NULL OR students.semester_id=excluded.semester_id)
        RETURNING user_id AS id,student_number AS "studentNumber"`);
      if (!record) throw new HttpError(409,"Use an approved transfer to change an existing student's program, batch or semester.");
      await tx.insert(audit).values({id:randomUUID(),actorId:user.id,action:"student.register",resourceId:record.id});
      items.push(record);
    }
    return items;
  });
}

export async function academicOverview(access:ErpAccess) {
  requireAcademicRead(access);
  const db=await database();
  const items=await erpRows<{id:string;department:string;faculty:string|null;programs:number;students:number;staff:number;courses:number;sections:number;registered:number;gpa:string|null}>(db,sql`
    SELECT d.id,dc.title AS department,fc.title AS faculty,
      (SELECT count(*)::int FROM academic_programs p WHERE p.department_id=d.id) AS programs,
      (SELECT count(*)::int FROM students s JOIN academic_programs p ON p.id=s.program_id WHERE p.department_id=d.id AND s.status='active') AS students,
      (SELECT count(*)::int FROM employees emp WHERE emp.department_id=d.id AND emp.status='active') AS staff,
      (SELECT count(*)::int FROM courses c WHERE c.department_id=d.id AND c.status='active') AS courses,
      (SELECT count(*)::int FROM course_sections cs JOIN courses c ON c.code=cs.course_code WHERE c.department_id=d.id) AS sections,
      (SELECT count(*)::int FROM enrollments e JOIN course_sections cs ON cs.id=e.section_id JOIN courses c ON c.code=cs.course_code
        WHERE c.department_id=d.id AND e.status='enrolled') AS registered,
      (SELECT round(avg(e.final_grade_points),2)::text FROM enrollments e JOIN course_sections cs ON cs.id=e.section_id
        JOIN courses c ON c.code=cs.course_code WHERE c.department_id=d.id AND e.grade_released_at IS NOT NULL) AS gpa
    FROM departments d JOIN content_items dc ON dc.id=d.id LEFT JOIN content_items fc ON fc.id=d.faculty_id
    WHERE ${academicScope(access,sql`d.id`,sql`d.faculty_id`)} ORDER BY fc.title,dc.title`);
  return {items};
}
