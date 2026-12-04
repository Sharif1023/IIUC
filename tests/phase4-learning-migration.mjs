import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { migrations } from "../src/server/migrations.ts";
import { contentMigration } from "../src/server/migration-content.ts";
import { curriculumProjectionMigration, homepageCopyMigration, institutionMigration } from "../src/server/migration-institution.ts";
import { academicErpMigration } from "../src/server/migration-erp-academic.ts";
import { registrationErpMigration } from "../src/server/migration-erp-registration.ts";

test("Session attendance extends legacy daily marks without changing the existing key or records",async()=>{
  const db=await PGlite.create();
  try {
    for (const migration of [...migrations,contentMigration,institutionMigration,homepageCopyMigration,curriculumProjectionMigration,academicErpMigration]) {
      for (const statement of migration.statements) await db.exec(statement);
    }
    const [teacher,student,semester,section,enrollment]=Array.from({length:5},()=>randomUUID());
    await db.query(`INSERT INTO users(id,email,name,password_hash,role) VALUES
      ($1,'teacher@example.test','Fixture instructor','unused','teacher'), ($2,'student@example.test','Fixture student','unused','student')`,[teacher,student]);
    await db.query("INSERT INTO employees(user_id) VALUES ($1)",[teacher]);
    await db.query("INSERT INTO students(user_id) VALUES ($1)",[student]);
    await db.query("INSERT INTO semesters(id,code,title,starts_on,ends_on) VALUES ($1,'FIXTURE','Fixture semester','2026-11-01','2026-12-12')",[semester]);
    await db.exec("INSERT INTO courses(code,title,credits) VALUES ('FIX-1','Fixture course',3)");
    await db.query("INSERT INTO course_sections(id,semester_id,course_code,section_code,teacher_id,capacity) VALUES ($1,$2,'FIX-1','A',$3,30)",[section,semester,teacher]);
    await db.query("INSERT INTO enrollments(id,student_id,section_id,status) VALUES ($1,$2,$3,'enrolled')",[enrollment,student,section]);
    await db.query("INSERT INTO attendance(enrollment_id,attended_on,status,recorded_by) VALUES ($1,'2026-11-06','late',$2)",[enrollment,teacher]);
    const original=(await db.query("SELECT * FROM attendance")).rows;
    for (const statement of registrationErpMigration.statements) await db.exec(statement);

    assert.deepEqual((await db.query("SELECT * FROM attendance")).rows,original);
    const [legacy]=(await db.query("SELECT id,status FROM attendance_sessions WHERE section_id=$1 AND session_number=1",[section])).rows;
    assert.equal(legacy.status,"approved");
    await assert.rejects(db.query("INSERT INTO attendance(enrollment_id,attended_on,status,recorded_by) VALUES ($1,'2026-11-06','present',$2)",[enrollment,teacher]),{code:"23505"});

    const newSession=randomUUID();
    await db.query(`INSERT INTO attendance_sessions(id,section_id,held_on,session_number,created_by,status)
      VALUES ($1,$2,'2026-11-06',2,$3,'approved')`,[newSession,section,teacher]);
    await db.query(`INSERT INTO attendance_session_marks(enrollment_id,session_id,status,recorded_by)
      VALUES ($1,$2,'present',$3)`,[enrollment,newSession,teacher]);
    const observations=(await db.query(`SELECT session_id,status,legacy FROM attendance_entries WHERE enrollment_id=$1 ORDER BY legacy DESC`,[enrollment])).rows;
    assert.deepEqual(observations,[{session_id:legacy.id,status:"late",legacy:true},{session_id:newSession,status:"present",legacy:false}]);
    assert.deepEqual((await db.query("SELECT * FROM attendance")).rows,original);
  } finally {
    await db.close();
  }
});
