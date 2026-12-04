import { sql } from "drizzle-orm";
import { database } from "./db";
import { HttpError } from "./http";
import { academicManager, academicRows, departmentScope, requireAcademicManager, type AcademicScope } from "./academic-access";
import { academicClassrooms, academicTimetable } from "./academic-timetable";

async function academicOverview(scope:AcademicScope) {
  const db=await database();
  const departments=departmentScope(scope,sql`d.id`,sql`d.faculty_id`);
  const managed=academicManager(scope);
  const [stats,student,calendar] = await Promise.all([
    managed ? academicRows(db,sql`
      SELECT
        (SELECT count(*)::int FROM faculties f JOIN content_items i ON i.id=f.id AND i.published WHERE ${scope.global}
          OR f.id=${scope.facultyId}::uuid OR EXISTS(SELECT 1 FROM departments d WHERE d.id=${scope.departmentId}::uuid AND d.faculty_id=f.id)) AS faculties,
        (SELECT count(*)::int FROM departments d JOIN content_items i ON i.id=d.id AND i.published WHERE ${departments}) AS departments,
        (SELECT count(*)::int FROM academic_programs p JOIN content_items i ON i.id=p.id AND i.published LEFT JOIN departments d ON d.id=p.department_id WHERE ${departments}) AS programs,
        (SELECT count(*)::int FROM courses c LEFT JOIN departments d ON d.id=c.department_id WHERE c.status='active' AND ${departments}) AS courses,
        (SELECT count(*)::int FROM course_sections s JOIN courses c ON c.code=s.course_code LEFT JOIN departments d ON d.id=c.department_id WHERE ${departments}) AS sections
    `) : [],
    scope.student ? academicRows(db,sql`
      SELECT s.student_number AS "studentNumber",i.title AS program,s.status,
        (SELECT coalesce(sum(progress.credits),0)::text FROM (
          SELECT DISTINCT c.code,c.credits FROM enrollments e JOIN course_sections cs ON cs.id=e.section_id
          JOIN courses c ON c.code=cs.course_code WHERE e.student_id=s.user_id AND e.status='completed'
        ) progress) AS "completedCredits",
        (SELECT cur.credit_requirement::text FROM curricula cur WHERE cur.program_id=(to_jsonb(s)->>'program_id')::uuid AND cur.status='approved'
          AND (cur.effective_on IS NULL OR cur.effective_on<=current_date) ORDER BY cur.version DESC LIMIT 1) AS "requiredCredits"
      FROM students s LEFT JOIN content_items i ON i.id=(to_jsonb(s)->>'program_id')::uuid WHERE s.user_id=${scope.userId}
    `) : [],
    academicRows(db,sql`
      SELECT e.id,e.title,e.kind,e.description,e.starts_at AS "startsAt",e.ends_at AS "endsAt",t.title AS semester
      FROM academic_calendar_entries e JOIN semesters t ON t.id=e.semester_id
      WHERE e.ends_at>=now() AND (${managed} OR (${scope.teacher} AND EXISTS(
        SELECT 1 FROM course_sections s WHERE s.semester_id=t.id AND s.teacher_id=${scope.userId})) OR (${scope.student} AND EXISTS(
        SELECT 1 FROM students s WHERE s.user_id=${scope.userId} AND (to_jsonb(s)->>'semester_id')::uuid=t.id UNION ALL
        SELECT 1 FROM enrollments z JOIN course_sections s ON s.id=z.section_id
        WHERE s.semester_id=t.id AND z.student_id=${scope.userId} AND z.status='enrolled'
      ))) ORDER BY e.starts_at LIMIT 40
    `),
  ]);
  return {managed,global:scope.global,approve:scope.global||Boolean(scope.facultyId),stats:stats[0]??null,student:student[0]??null,calendar};
}

export async function readAcademicCatalog(scope:AcademicScope,resource:string,params:URLSearchParams) {
  if (resource==="overview") return academicOverview(scope);
  if (resource==="timetable") return academicTimetable(scope,params);
  if (resource==="transfer-options") {
    if (!scope.student && !academicManager(scope)) throw new HttpError(403,"Transfer options are limited to students and academic officers.");
    const db=await database();
    const visible=sql`(${scope.student} OR ${departmentScope(scope,sql`d.id`,sql`d.faculty_id`)})`;
    const [programs,batches,semesters]=await Promise.all([
      academicRows(db,sql`SELECT p.id,i.title,p.department_id AS "departmentId" FROM academic_programs p
        JOIN content_items i ON i.id=p.id AND i.published LEFT JOIN departments d ON d.id=p.department_id
        WHERE ${visible} ORDER BY i.title`),
      academicRows(db,sql`SELECT b.id,b.code,b.title,b.program_id AS "programId",b.session_id AS "sessionId"
        FROM academic_batches b JOIN academic_programs p ON p.id=b.program_id
        JOIN content_items i ON i.id=p.id AND i.published LEFT JOIN departments d ON d.id=p.department_id
        WHERE ${visible} ORDER BY i.title,b.code`),
      academicRows(db,sql`SELECT s.id,s.code,s.title,s.session_id AS "sessionId",s.starts_on::text AS "startsOn",s.ends_on::text AS "endsOn"
        FROM semesters s WHERE s.session_id IS NOT NULL ORDER BY s.starts_on DESC,s.code`),
    ]);
    return {programs,batches,semesters};
  }
  requireAcademicManager(scope);
  if (resource==="classrooms") return academicClassrooms(scope,params);
  const db=await database();
  const departments=departmentScope(scope,sql`d.id`,sql`d.faculty_id`);
  switch (resource) {
    case "references": {
      const [campuses,faculties,departmentItems,programs,teachers] = await Promise.all([
        academicRows(db,sql`SELECT id,code,name FROM campuses ORDER BY name`),
        academicRows(db,sql`SELECT f.id,i.title FROM faculties f JOIN content_items i ON i.id=f.id WHERE i.published
          AND (${scope.global} OR f.id=${scope.facultyId}::uuid OR EXISTS(SELECT 1 FROM departments d WHERE d.id=${scope.departmentId}::uuid AND d.faculty_id=f.id)) ORDER BY i.title`),
        academicRows(db,sql`SELECT d.id,i.title,d.faculty_id AS "facultyId" FROM departments d JOIN content_items i ON i.id=d.id
          WHERE i.published AND ${departments} ORDER BY i.title`),
        academicRows(db,sql`SELECT p.id,i.title,p.department_id AS "departmentId",p.credit_system AS "creditSystem" FROM academic_programs p
          JOIN content_items i ON i.id=p.id LEFT JOIN departments d ON d.id=p.department_id WHERE i.published AND ${departments} ORDER BY i.title`),
        academicRows(db,sql`SELECT e.user_id AS id,u.name FROM employees e JOIN users u ON u.id=e.user_id
          LEFT JOIN departments d ON d.id=e.department_id WHERE e.status='active'
          AND ${departmentScope(scope,sql`d.id`,sql`coalesce(e.faculty_id,d.faculty_id)`)}
          AND EXISTS(SELECT 1 FROM identity_user_roles r JOIN identity_role_permissions p ON p.role_code=r.role_code
            WHERE r.user_id=e.user_id AND p.permission_code='teaching.manage') ORDER BY u.name LIMIT 500`),
      ]);
      return {campuses,faculties,departments:departmentItems,programs,teachers};
    }
    case "years": return {items:await academicRows(db,sql`
      SELECT id,code,title,starts_on::text AS "startsOn",ends_on::text AS "endsOn" FROM academic_years ORDER BY starts_on DESC
    `)};
    case "sessions": return {items:await academicRows(db,sql`
      SELECT s.id,s.code,s.title,s.starts_on::text AS "startsOn",s.ends_on::text AS "endsOn",s.year_id AS "yearId",y.title AS year
      FROM academic_sessions s JOIN academic_years y ON y.id=s.year_id ORDER BY s.starts_on DESC,s.code
    `)};
    case "semesters": return {items:await academicRows(db,sql`
      SELECT t.id,t.code,t.title,t.starts_on::text AS "startsOn",t.ends_on::text AS "endsOn",t.session_id AS "sessionId",s.title AS session,
        t.term_code AS "termCode",t.registration_opens_at AS "registrationOpensAt",t.registration_closes_at AS "registrationClosesAt",t.credit_limit AS "creditLimit"
      FROM semesters t LEFT JOIN academic_sessions s ON s.id=t.session_id ORDER BY t.starts_on DESC,t.code
    `)};
    case "batches": return {items:await academicRows(db,sql`
      SELECT b.id,b.code,b.title,b.program_id AS "programId",i.title AS program,b.session_id AS "sessionId",s.title AS session
      FROM academic_batches b JOIN academic_programs p ON p.id=b.program_id JOIN content_items i ON i.id=p.id
      JOIN academic_sessions s ON s.id=b.session_id LEFT JOIN departments d ON d.id=p.department_id WHERE ${departments}
      ORDER BY s.starts_on DESC,i.title,b.code
    `)};
    case "courses": return {items:await academicRows(db,sql`
      SELECT c.id,c.code,c.title,c.description,c.credits,c.department_id AS "departmentId",i.title AS department,c.learning_outcomes AS "learningOutcomes",
        c.course_type AS "courseType",c.status,
        ARRAY(SELECT edge.prerequisite_code FROM course_prerequisites edge WHERE edge.course_code=c.code ORDER BY edge.prerequisite_code) AS prerequisites
      FROM courses c LEFT JOIN departments d ON d.id=c.department_id LEFT JOIN content_items i ON i.id=d.id
      WHERE ${departments} ORDER BY c.code LIMIT 1000
    `)};
    case "curricula": return {items:await academicRows(db,sql`
      SELECT cur.id,cur.program_id AS "programId",p.title AS program,cur.version,cur.title,cur.status,cur.effective_on::text AS "effectiveOn",
        cur.credit_requirement AS "creditRequirement",cur.approved_at AS "approvedAt",cur.catalog_managed AS "catalogManaged",
        coalesce((SELECT jsonb_agg(jsonb_build_object('courseCode',x.course_code,'title',c.title,'term',x.term,'courseType',x.course_type,'credits',c.credits)
          ORDER BY x.term,x.course_code) FROM curriculum_courses x JOIN courses c ON c.code=x.course_code WHERE x.curriculum_id=cur.id),'[]'::jsonb) AS courses
      FROM curricula cur JOIN academic_programs a ON a.id=cur.program_id JOIN content_items p ON p.id=a.id
      LEFT JOIN departments d ON d.id=a.department_id WHERE ${departments} ORDER BY p.title,cur.version DESC LIMIT 500
    `)};
    case "sections": return {items:await academicRows(db,sql`
      SELECT s.id,s.course_code AS "courseCode",c.title AS course,s.section_code AS "sectionCode",t.title AS semester,s.semester_id AS "semesterId",
        s.teacher_id AS "teacherId",u.name AS teacher,s.capacity,
        (SELECT count(*)::int FROM enrollments e WHERE e.section_id=s.id AND e.status='enrolled') AS enrolled
      FROM course_sections s JOIN semesters t ON t.id=s.semester_id JOIN courses c ON c.code=s.course_code
      LEFT JOIN users u ON u.id=s.teacher_id LEFT JOIN departments d ON d.id=c.department_id
      WHERE ${departments} ORDER BY t.starts_on DESC,c.code,s.section_code LIMIT 800
    `)};
    case "schedules": return academicTimetable(scope,params);
    case "calendar": return {items:await academicRows(db,sql`
      SELECT e.id,e.title,e.description,e.kind,e.starts_at AS "startsAt",e.ends_at AS "endsAt",e.semester_id AS "semesterId",t.title AS semester
      FROM academic_calendar_entries e JOIN semesters t ON t.id=e.semester_id ORDER BY e.starts_at DESC LIMIT 500
    `)};
    case "affiliations": {
      requireAcademicManager(scope,true);
      return {items:await academicRows(db,sql`
        SELECT e.user_id AS id,u.name,e.department_id AS "departmentId",e.faculty_id AS "facultyId",d.title AS department,f.title AS faculty
        FROM employees e JOIN users u ON u.id=e.user_id LEFT JOIN content_items d ON d.id=e.department_id
        LEFT JOIN content_items f ON f.id=e.faculty_id WHERE e.status='active' ORDER BY u.name LIMIT 500
      `)};
    }
    default: throw new HttpError(404,"Academic resource not found.");
  }
}
