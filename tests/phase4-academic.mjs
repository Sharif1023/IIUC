import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { matchingClassConflict } from "../src/server/academic-slot-conflicts.ts";
import { migrations } from "../src/server/migrations.ts";
import { contentMigration } from "../src/server/migration-content.ts";
import { academicErpMigration } from "../src/server/migration-erp-academic.ts";
import { curriculumProjectionMigration, homepageCopyMigration, institutionMigration } from "../src/server/migration-institution.ts";

test("Academic migration preserves catalog progress and timetable SQL detects room, teacher, and enrollment conflicts", async t=>{
  const database=await PGlite.create();
  try {
    for (const migration of [...migrations,contentMigration,institutionMigration,homepageCopyMigration,curriculumProjectionMigration]) {
      for (const statement of migration.statements) await database.exec(statement);
    }
    const courseCodes=["AUDIT-101","AUDIT-102","AUDIT-103"];
    const facultyId=randomUUID(),departmentId=randomUUID(),programId=randomUUID();
    const first=randomUUID(),overlap=randomUUID(),different=randomUUID();
    const teacherId=randomUUID(),studentId=randomUUID();
    const firstSection=randomUUID(),overlapSection=randomUUID(),differentSection=randomUUID(),meeting=randomUUID();
    const classroomId=randomUUID(),otherClassroomId=randomUUID(),campusId=randomUUID();
    const yearId=randomUUID(),sessionId=randomUUID();
    const sql=async(statement,parameters=[])=>database.query(statement,parameters);

    await sql(`INSERT INTO content_items(id,slug,kind,title,description,body,meta,published)
      VALUES ($1,'audit-faculty','faculty','Faculty','','','{"section":"academics"}',true),
        ($2,'audit-department','department','Department','','','{"section":"academics","facultySlug":"audit-faculty"}',true),
        ($3,'audit-program','program','Program','','',$4,true)`,[facultyId,departmentId,programId,
      JSON.stringify({section:"academics",department:"audit-department",courses:JSON.stringify([{code:courseCodes[0],title:"Catalog course",credits:3,term:"1"}])})]);
    await sql(`INSERT INTO semesters(id,code,title,starts_on,ends_on) VALUES
      ($1,'MARK-A','First','2027-01-04','2027-02-01'),($2,'MARK-B','Overlap','2027-01-25','2027-02-26'),($3,'MARK-C','Later','2027-03-01','2027-04-01')`,[first,overlap,different]);

    await t.test("additive upgrade preserves the original catalog curriculum and disabled registration for legacy semesters",async()=>{
      for (const statement of academicErpMigration.statements) await database.exec(statement);
      const catalog=(await sql(`SELECT courses.code, courses.status, courses.credits::text, cur.status AS approval
        FROM courses JOIN curriculum_courses term ON term.course_code=courses.code JOIN curricula cur ON cur.id=term.curriculum_id WHERE cur.program_id=$1`,[programId])).rows;
      assert.deepEqual(catalog,[{code:courseCodes[0],status:"active",credits:"3.0",approval:"approved"}]);
      const semester=(await sql("SELECT registration_opens_at,registration_closes_at,credit_limit::text FROM semesters WHERE id=$1",[first])).rows[0];
      assert.deepEqual(semester,{registration_opens_at:null,registration_closes_at:null,credit_limit:"18.0"});
      await assert.rejects(sql("UPDATE semesters SET registration_opens_at='2027-01-04Z' WHERE id=$1",[first]),{code:"23514"});
      await sql(`INSERT INTO academic_years(id,code,title,starts_on,ends_on) VALUES ($1,'2027','2027','2027-01-01','2027-12-31')`,[yearId]);
      await sql(`INSERT INTO academic_sessions(id,year_id,code,title,starts_on,ends_on) VALUES ($1,$2,'SPRING','Spring','2027-01-01','2027-06-30')`,[sessionId,yearId]);
      await sql(`INSERT INTO academic_batches(id,program_id,session_id,code,title) VALUES ($1,$2,$3,'A','Batch A')`,[randomUUID(),programId,sessionId]);
      await assert.rejects(sql(`INSERT INTO academic_batches(id,program_id,session_id,code,title) VALUES ($1,$2,$3,'A','Duplicate Batch')`,
        [randomUUID(),programId,sessionId]),{code:"23505"});
    });

    await sql(`INSERT INTO users(id,name,email,password_hash,role) VALUES
      ($1,'Teacher','teacher@example.test','unused','teacher'),($2,'Student','student@example.test','unused','student')`,[teacherId,studentId]);
    await sql("INSERT INTO employees(user_id,department_id,faculty_id) VALUES ($1,$2,$3)",[teacherId,departmentId,facultyId]);
    await sql("INSERT INTO students(user_id) VALUES ($1)",[studentId]);
    await sql("INSERT INTO campuses(id,code,name) VALUES ($1,'AUDIT','Audit campus')",[campusId]);
    await sql(`INSERT INTO classrooms(id,campus_id,code,name,capacity) VALUES ($1,$3,'AUD-1','Room 1',40),($2,$3,'AUD-2','Room 2',40)`,[classroomId,otherClassroomId,campusId]);
    await sql(`INSERT INTO courses(code,title,credits,department_id) VALUES ($1,'Second',3,$3),($2,'Third',3,$3)`,[courseCodes[1],courseCodes[2],departmentId]);
    await sql(`INSERT INTO course_sections(id,semester_id,course_code,section_code,teacher_id,capacity) VALUES
      ($1,$4,$7,'A',$10,30),($2,$5,$8,'A',NULL,30),($3,$6,$9,'A',NULL,30)`,
      [firstSection,overlapSection,differentSection,first,overlap,different,...courseCodes,teacherId]);
    await sql(`INSERT INTO class_schedules(id,section_id,campus_id,room,classroom_id,weekday,starts_at,ends_at)
      VALUES ($1,$2,$3,'AUD-1',$4,1,'09:00','10:00')`,[meeting,firstSection,campusId,classroomId]);
    const db=drizzle(database);
    const candidate={id:null,sectionId:overlapSection,semesterId:overlap,teacherId:null,classroomId,campusId,roomCode:"AUD-1",weekday:1,startsAt:"09:30",endsAt:"10:30"};
    const match=async patch=>(await db.execute(matchingClassConflict({...candidate,...patch}))).rows[0]?.reason;

    await t.test("room and teacher overlap across academic periods, with adjacent slots and separate periods allowed",async()=>{
      assert.match(await match({}),/classroom/);
      assert.match(await match({classroomId:otherClassroomId,roomCode:"AUD-2",teacherId}),/teacher/);
      assert.equal(await match({startsAt:"10:00",endsAt:"10:50"}),undefined);
      assert.equal(await match({sectionId:differentSection,semesterId:different,teacherId}),undefined);
      assert.equal(await match({id:meeting,sectionId:firstSection,semesterId:first,teacherId}),undefined);
    });
    await t.test("only active enrolled students cause shared-section conflicts",async()=>{
      await sql(`INSERT INTO enrollments(id,student_id,section_id,status) VALUES ($1,$3,$4,'enrolled'),($2,$3,$5,'enrolled')`,
        [randomUUID(),randomUUID(),studentId,firstSection,overlapSection]);
      const otherRoom={classroomId:otherClassroomId,roomCode:"AUD-2"};
      assert.match(await match(otherRoom),/enrolled student/);
      await sql("UPDATE enrollments SET status='withdrawn' WHERE section_id=$1",[firstSection]);
      assert.equal(await match(otherRoom),undefined);
    });
  } finally {
    await database.close();
  }
});
