import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { database } from "./db";
import { field, HttpError } from "./http";
import {
  academicChoice, academicCode, academicDate, academicId, academicInstant, academicNumber, academicRows, departmentScope,
  optionalAcademicId, recordAcademicChange, requireAcademicDepartment, requireAcademicManager, requireAcademicProgram,
  type AcademicInput, type AcademicScope, type AcademicTransaction,
} from "./academic-access";
import { lockAcademicSemesters, saveAcademicClassroom, saveAcademicSchedule, saveAcademicSection } from "./academic-timetable";

const courseTypes = ["core","elective"] as const;
const curriculumStates = ["approve","archive"] as const;
const calendarKinds = ["registration","class","examination","holiday","event","deadline"] as const;

function academicDates(body:AcademicInput) {
  const startsOn=academicDate(body,"startsOn"),endsOn=academicDate(body,"endsOn");
  if (endsOn<startsOn) throw new HttpError(400,"The end date must follow the starting date.");
  return {startsOn,endsOn};
}

async function saveYear(tx:AcademicTransaction,scope:AcademicScope,body:AcademicInput) {
  requireAcademicManager(scope,true);
  const id=optionalAcademicId(body,"id");
  const title=field(body,"title",120),{startsOn,endsOn}=academicDates(body);
  if (id) {
    const [existing]=await academicRows(tx,sql`SELECT id FROM academic_years WHERE id=${id} FOR UPDATE`);
    if (!existing) throw new HttpError(404,"Academic year not found.");
    const [conflict]=await academicRows(tx,sql`SELECT id FROM academic_sessions WHERE year_id=${id} AND (starts_on<${startsOn} OR ends_on>${endsOn}) LIMIT 1`);
    if (conflict) throw new HttpError(409,"The year must still contain its academic sessions.");
    await tx.execute(sql`UPDATE academic_years SET title=${title},starts_on=${startsOn},ends_on=${endsOn} WHERE id=${id}`);
    return id;
  }
  const created=randomUUID();
  await tx.execute(sql`INSERT INTO academic_years(id,code,title,starts_on,ends_on) VALUES (${created},${academicCode(body)},${title},${startsOn},${endsOn})`);
  return created;
}

async function saveSession(tx:AcademicTransaction,scope:AcademicScope,body:AcademicInput) {
  requireAcademicManager(scope,true);
  const id=optionalAcademicId(body,"id");
  const title=field(body,"title",120),{startsOn,endsOn}=academicDates(body);
  const previous=id ? (await academicRows<{yearId:string}>(tx,sql`SELECT year_id AS "yearId" FROM academic_sessions WHERE id=${id}`))[0] : null;
  if (id && !previous) throw new HttpError(404,"Academic session not found.");
  const yearId=previous?.yearId ?? academicId(body,"yearId");
  const [year]=await academicRows<{startsOn:string;endsOn:string}>(tx,sql`SELECT starts_on::text AS "startsOn",ends_on::text AS "endsOn"
    FROM academic_years WHERE id=${yearId} FOR UPDATE`);
  if (!year) throw new HttpError(404,"Academic year not found.");
  if (startsOn<year.startsOn || endsOn>year.endsOn) throw new HttpError(400,"Session dates must fall within the academic year.");
  if (id) {
    await tx.execute(sql`SELECT id FROM academic_sessions WHERE id=${id} FOR UPDATE`);
    const [conflict]=await academicRows(tx,sql`SELECT id FROM semesters WHERE session_id=${id} AND (starts_on<${startsOn} OR ends_on>${endsOn}) LIMIT 1`);
    if (conflict) throw new HttpError(409,"The session dates must still contain its semesters.");
    await tx.execute(sql`UPDATE academic_sessions SET title=${title},starts_on=${startsOn},ends_on=${endsOn} WHERE id=${id}`);
    return id;
  }
  const created=randomUUID();
  await tx.execute(sql`INSERT INTO academic_sessions(id,year_id,code,title,starts_on,ends_on)
    VALUES (${created},${yearId},${academicCode(body)},${title},${startsOn},${endsOn})`);
  return created;
}

async function saveSemester(tx:AcademicTransaction,scope:AcademicScope,body:AcademicInput) {
  requireAcademicManager(scope,true);
  const id=optionalAcademicId(body,"id");
  const creditLimit=academicNumber(body,"creditLimit",0.1,100,10);
  const opens=body.registrationOpensAt ? academicInstant(body,"registrationOpensAt") : null;
  const closes=body.registrationClosesAt ? academicInstant(body,"registrationClosesAt") : null;
  if (Boolean(opens)!==Boolean(closes) || (opens && closes && closes<=opens)) throw new HttpError(400,"Choose registration opening and closing times in order or leave both blank.");
  if (body.action==="window") {
    if (!id) throw new HttpError(400,"Choose a semester for this registration window.");
    await lockAcademicSemesters(tx,id);
    await tx.execute(sql`UPDATE semesters SET registration_opens_at=${opens},registration_closes_at=${closes},credit_limit=${creditLimit} WHERE id=${id}`);
    return id;
  }
  const title=field(body,"title",120),{startsOn,endsOn}=academicDates(body);
  const termCode=academicCode(body,"termCode");
  const previous=id ? (await academicRows<{sessionId:string|null;startsOn:string;endsOn:string}>(tx,sql`
    SELECT session_id AS "sessionId",starts_on::text AS "startsOn",ends_on::text AS "endsOn" FROM semesters WHERE id=${id}
  `))[0] : null;
  if (id && !previous) throw new HttpError(404,"Semester not found.");
  const sessionId=previous?.sessionId ?? academicId(body,"sessionId");
  const [session]=await academicRows<{startsOn:string;endsOn:string}>(tx,sql`SELECT starts_on::text AS "startsOn",ends_on::text AS "endsOn"
    FROM academic_sessions WHERE id=${sessionId} FOR UPDATE`);
  if (!session) throw new HttpError(404,"Academic session not found.");
  if (startsOn<session.startsOn || endsOn>session.endsOn) throw new HttpError(400,"Semester dates must fall within the academic session.");
  if (id) {
    await lockAcademicSemesters(tx,id);
    if (startsOn!==previous?.startsOn || endsOn!==previous?.endsOn) {
      const [section]=await academicRows(tx,sql`SELECT id FROM course_sections WHERE semester_id=${id} LIMIT 1`);
      if (section) throw new HttpError(409,"Semester dates are fixed after sections are allocated.");
    }
    await tx.execute(sql`UPDATE semesters SET title=${title},starts_on=${startsOn},ends_on=${endsOn},session_id=${sessionId},term_code=${termCode},
      registration_opens_at=${opens},registration_closes_at=${closes},credit_limit=${creditLimit} WHERE id=${id}`);
    return id;
  }
  const created=randomUUID();
  await tx.execute(sql`INSERT INTO semesters(id,code,title,starts_on,ends_on,session_id,term_code,registration_opens_at,registration_closes_at,credit_limit)
    VALUES (${created},${academicCode(body)},${title},${startsOn},${endsOn},${sessionId},${termCode},${opens},${closes},${creditLimit})`);
  return created;
}

async function saveBatch(tx:AcademicTransaction,scope:AcademicScope,body:AcademicInput) {
  const id=optionalAcademicId(body,"id");
  const title=field(body,"title",120);
  if (id) {
    const [batch]=await academicRows<{programId:string}>(tx,sql`SELECT program_id AS "programId" FROM academic_batches WHERE id=${id}`);
    if (!batch) throw new HttpError(404,"Academic batch not found.");
    await requireAcademicProgram(tx,scope,batch.programId);
    await tx.execute(sql`UPDATE academic_batches SET title=${title} WHERE id=${id}`);
    return id;
  }
  const programId=academicId(body,"programId"),sessionId=academicId(body,"sessionId"),created=randomUUID();
  await requireAcademicProgram(tx,scope,programId);
  if (!(await academicRows(tx,sql`SELECT id FROM academic_sessions WHERE id=${sessionId}`)).length) throw new HttpError(404,"Academic session not found.");
  await tx.execute(sql`INSERT INTO academic_batches(id,program_id,session_id,code,title) VALUES (${created},${programId},${sessionId},${academicCode(body)},${title})`);
  return created;
}

function boundedArray(value:unknown,label:string,max:number):unknown[] {
  if (value===undefined) return [];
  if (!Array.isArray(value) || value.length>max) throw new HttpError(400,`Enter up to ${max} ${label}.`);
  return value;
}

async function saveCourse(tx:AcademicTransaction,scope:AcademicScope,body:AcademicInput) {
  const id=optionalAcademicId(body,"id");
  const departmentId=academicId(body,"departmentId");
  await requireAcademicDepartment(tx,scope,departmentId);
  const title=field(body,"title",160),description=field({...body,description:body.description??""},"description",4000,0);
  const credits=academicNumber(body,"credits",0,100,10);
  const type=academicChoice(body,"courseType",courseTypes);
  const status=academicChoice(body,"status",["active","inactive"]);
  const outcomes=boundedArray(body.learningOutcomes,"learning outcomes",20).map(outcome=>field({outcome},"outcome",450));
  const prerequisites=[...new Set(boundedArray(body.prerequisites,"prerequisites",20).map(code=>academicCode({code})))];
  // Lock prerequisite changes across courses so concurrent editors cannot introduce a cycle.
  await tx.execute(sql`LOCK TABLE course_prerequisites IN SHARE ROW EXCLUSIVE MODE`);
  const previous=id ? (await academicRows<{code:string;departmentId:string|null}>(tx,sql`
    SELECT c.code,c.department_id AS "departmentId" FROM courses c LEFT JOIN departments d ON d.id=c.department_id
    WHERE c.id=${id} AND ${departmentScope(scope,sql`d.id`,sql`d.faculty_id`)} FOR UPDATE OF c
  `))[0] : null;
  if (id&&!previous) throw new HttpError(404,"Course unavailable in your academic scope.");
  const code=previous?.code ?? academicCode(body);
  const courseId=id ?? randomUUID();
  if (previous && previous.departmentId!==departmentId && (await academicRows(tx,sql`SELECT id FROM course_sections WHERE course_code=${code} LIMIT 1`)).length) {
    throw new HttpError(409,"A course with teaching sections cannot move to a different department.");
  }
  if (prerequisites.includes(code)) throw new HttpError(400,"A course cannot depend on itself.");
  if (prerequisites.length) {
    const selected=sql`SELECT jsonb_array_elements_text(${JSON.stringify(prerequisites)}::jsonb)`;
    const existing=await academicRows(tx,sql`SELECT code FROM courses WHERE code IN (${selected}) AND status='active'`);
    if (existing.length!==prerequisites.length) throw new HttpError(400,"Every prerequisite must be an active course.");
    const [cycle]=await academicRows(tx,sql`WITH RECURSIVE inherited(code) AS (${selected}
      UNION SELECT p.prerequisite_code FROM course_prerequisites p JOIN inherited parent ON parent.code=p.course_code)
      SELECT code FROM inherited WHERE code=${code} LIMIT 1`);
    if (cycle) throw new HttpError(409,"Those prerequisites would create a cycle.");
  }
  if (id) await tx.execute(sql`UPDATE courses SET title=${title},description=${description},credits=${credits},department_id=${departmentId},
    learning_outcomes=ARRAY(SELECT jsonb_array_elements_text(${JSON.stringify(outcomes)}::jsonb)),course_type=${type},status=${status},catalog_managed=false WHERE id=${id}`);
  else await tx.execute(sql`INSERT INTO courses(id,code,title,description,credits,department_id,learning_outcomes,course_type,status)
    VALUES (${courseId},${code},${title},${description},${credits},${departmentId},ARRAY(SELECT jsonb_array_elements_text(${JSON.stringify(outcomes)}::jsonb)),${type},${status})`);
  await tx.execute(sql`DELETE FROM course_prerequisites WHERE course_code=${code}`);
  if (prerequisites.length) await tx.execute(sql`INSERT INTO course_prerequisites(course_code,prerequisite_code)
    SELECT ${code},value FROM jsonb_array_elements_text(${JSON.stringify(prerequisites)}::jsonb)`);
  return courseId;
}

async function saveCurriculum(tx:AcademicTransaction,scope:AcademicScope,body:AcademicInput) {
  const id=optionalAcademicId(body,"id");
  const previous=id ? (await academicRows<{programId:string;status:string;catalogManaged:boolean}>(tx,sql`
    SELECT program_id AS "programId",status,catalog_managed AS "catalogManaged" FROM curricula WHERE id=${id} FOR UPDATE
  `))[0] : null;
  if (id && !previous) throw new HttpError(404,"Curriculum not found.");
  const programId=previous?.programId ?? academicId(body,"programId");
  await requireAcademicProgram(tx,scope,programId);
  if (id && previous && body.action!==undefined) {
    if (!scope.global && !scope.facultyId) throw new HttpError(403,"Curriculum approval requires a registrar or dean.");
    const action=academicChoice(body,"action",curriculumStates);
    if (previous.catalogManaged) throw new HttpError(409,"Create a new version to manage the published catalog curriculum.");
    if (action==="approve") {
      if (previous.status!=="draft") throw new HttpError(409,"Only a draft curriculum can be approved.");
      const [credits]=await academicRows<{ready:boolean}>(tx,sql`
        SELECT EXISTS(SELECT 1 FROM curriculum_courses WHERE curriculum_id=${id})
          AND NOT EXISTS(SELECT 1 FROM curriculum_courses c JOIN courses d ON d.code=c.course_code WHERE c.curriculum_id=${id} AND d.status<>'active')
          AND coalesce((SELECT sum(d.credits) FROM curriculum_courses c JOIN courses d ON d.code=c.course_code WHERE c.curriculum_id=${id}),0)
            >= coalesce((SELECT credit_requirement FROM curricula WHERE id=${id}),0) AS ready
      `);
      if (!credits.ready) throw new HttpError(409,"Assign active courses with enough credits before approving this curriculum.");
      await tx.execute(sql`UPDATE curricula SET status='approved',approved_by=${scope.userId},approved_at=now() WHERE id=${id}`);
    } else {
      if (previous.status==="archived") throw new HttpError(409,"The curriculum is already archived.");
      await tx.execute(sql`UPDATE curricula SET status='archived' WHERE id=${id}`);
    }
    return id;
  }
  if (previous && previous.status!=="draft") throw new HttpError(409,"Create a new version to change an approved or archived curriculum.");
  const title=field(body,"title",120);
  const effective=body.effectiveOn ? academicDate(body,"effectiveOn") : null;
  const credits=academicNumber(body,"creditRequirement",0.1,1000,10);
  const members=boundedArray(body.courses,"curriculum courses",200).map(value=>{
    if (!value || typeof value!=="object" || Array.isArray(value)) throw new HttpError(400,"Give each curriculum course a term and type.");
    const item=value as AcademicInput;
    return {code:academicCode(item,"courseCode"),term:academicCode(item,"term"),type:academicChoice(item,"courseType",courseTypes)};
  });
  if (new Set(members.map(item=>item.code)).size!==members.length) throw new HttpError(400,"Assign each course only once per curriculum version.");
  if (members.length) {
    const courses=await academicRows(tx,sql`SELECT code FROM courses WHERE status='active' AND code IN (SELECT jsonb_array_elements_text(${JSON.stringify(members.map(item=>item.code))}::jsonb))`);
    if (courses.length!==members.length) throw new HttpError(400,"Choose active curriculum courses.");
  }
  const curriculumId=id ?? randomUUID();
  if (id) await tx.execute(sql`UPDATE curricula SET title=${title},effective_on=${effective},credit_requirement=${credits} WHERE id=${id}`);
  else {
    await tx.execute(sql`SELECT id FROM academic_programs WHERE id=${programId} FOR UPDATE`);
    await tx.execute(sql`INSERT INTO curricula(id,program_id,version,title,effective_on,status,credit_requirement)
      SELECT ${curriculumId},${programId},coalesce(max(version),0)+1,${title},${effective},'draft',${credits} FROM curricula WHERE program_id=${programId}`);
  }
  await tx.execute(sql`DELETE FROM curriculum_courses WHERE curriculum_id=${curriculumId}`);
  if (members.length) await tx.execute(sql`INSERT INTO curriculum_courses(curriculum_id,course_code,term,course_type)
    SELECT ${curriculumId},record.code,record.term,record.type FROM jsonb_to_recordset(${JSON.stringify(members)}::jsonb) AS record(code text,term text,type text)`);
  return curriculumId;
}

async function saveCalendar(tx:AcademicTransaction,scope:AcademicScope,body:AcademicInput) {
  requireAcademicManager(scope,true);
  const id=optionalAcademicId(body,"id");
  const title=field(body,"title",120),description=field({...body,description:body.description??""},"description",2000,0);
  const kind=academicChoice(body,"kind",calendarKinds);
  const startsAt=academicInstant(body,"startsAt"),endsAt=academicInstant(body,"endsAt");
  if (endsAt<startsAt) throw new HttpError(400,"The calendar end cannot precede its start.");
  if (id) {
    const [entry]=await academicRows(tx,sql`UPDATE academic_calendar_entries SET title=${title},kind=${kind},description=${description},
      starts_at=${startsAt},ends_at=${endsAt} WHERE id=${id} RETURNING id`);
    if (!entry) throw new HttpError(404,"Academic calendar entry not found.");
    return id;
  }
  const semesterId=academicId(body,"semesterId"),created=randomUUID();
  if (!(await academicRows(tx,sql`SELECT id FROM semesters WHERE id=${semesterId}`)).length) throw new HttpError(404,"Semester not found.");
  await tx.execute(sql`INSERT INTO academic_calendar_entries(id,semester_id,title,kind,description,starts_at,ends_at)
    VALUES (${created},${semesterId},${title},${kind},${description},${startsAt},${endsAt})`);
  return created;
}

async function saveAffiliation(tx:AcademicTransaction,scope:AcademicScope,body:AcademicInput) {
  requireAcademicManager(scope,true);
  const id=academicId(body,"id"),departmentId=optionalAcademicId(body,"departmentId");
  const facultyId=optionalAcademicId(body,"facultyId");
  if (departmentId) {
    const [department]=await academicRows<{facultyId:string|null}>(tx,sql`SELECT faculty_id AS "facultyId" FROM departments WHERE id=${departmentId}`);
    if (!department) throw new HttpError(404,"Department not found.");
    if (facultyId && department.facultyId!==facultyId) throw new HttpError(400,"Choose the faculty that contains this department.");
  }
  if (facultyId && !(await academicRows(tx,sql`SELECT id FROM faculties WHERE id=${facultyId}`)).length) throw new HttpError(404,"Faculty not found.");
  const [employee]=await academicRows(tx,sql`UPDATE employees SET faculty_id=${facultyId},department_id=${departmentId}
    WHERE user_id=${id} AND status='active' RETURNING user_id`);
  if (!employee) throw new HttpError(404,"Active employee not found.");
  return id;
}

async function saveProgram(tx:AcademicTransaction,scope:AcademicScope,body:AcademicInput) {
  const id=academicId(body,"id");
  await requireAcademicProgram(tx,scope,id);
  const system=academicChoice(body,"creditSystem",["credit-hours","ects","institutional"]);
  await tx.execute(sql`UPDATE academic_programs SET credit_system=${system} WHERE id=${id}`);
  return id;
}

const mutations={years:saveYear,sessions:saveSession,semesters:saveSemester,batches:saveBatch,courses:saveCourse,
  curricula:saveCurriculum,calendar:saveCalendar,affiliations:saveAffiliation,programs:saveProgram};

export async function saveAcademicRecord(scope:AcademicScope,resource:string,body:AcademicInput) {
  requireAcademicManager(scope);
  if (resource==="sections") return saveAcademicSection(scope,body);
  if (resource==="schedules") return saveAcademicSchedule(scope,body);
  if (resource==="classrooms") return saveAcademicClassroom(scope,body);
  if (!Object.hasOwn(mutations,resource)) throw new HttpError(404,"Academic resource not found.");
  return (await database()).transaction(async tx=>{
    const id=await mutations[resource as keyof typeof mutations](tx,scope,body);
    const suffix=body.action==="approve" || body.action==="archive" ? body.action : body.id ? "update" : "create";
    await recordAcademicChange(tx,scope,`${resource}-${suffix}`,id);
    return {id};
  });
}
