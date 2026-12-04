import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { migrations } from "../src/server/migrations.ts";
import { contentMigration } from "../src/server/migration-content.ts";
import { curriculumProjectionMigration, homepageCopyMigration, institutionMigration } from "../src/server/migration-institution.ts";
import { academicErpMigration } from "../src/server/migration-erp-academic.ts";
import { registrationErpMigration } from "../src/server/migration-erp-registration.ts";
import { hashPassword } from "../src/server/password.ts";

async function prepare(directory) {
  const db=await PGlite.create(directory);
  try {
    await db.exec("CREATE TABLE schema_migrations(version int PRIMARY KEY,applied_at timestamptz NOT NULL DEFAULT now())");
    for (const migration of [...migrations,contentMigration,institutionMigration,homepageCopyMigration,curriculumProjectionMigration,academicErpMigration,registrationErpMigration]) {
      for (const statement of migration.statements) await db.exec(statement);
      await db.query("INSERT INTO schema_migrations(version) VALUES ($1)",[migration.version]);
    }
    const password=`Attendance test ${randomUUID()}`;
    const hash=await hashPassword(password);
    const [teacher,other,student,semester,section,enrollment]=Array.from({length:6},()=>randomUUID());
    await db.query(`INSERT INTO users(id,name,email,password_hash,role) VALUES
      ($1,'Fixture teacher','teacher@example.test',$4,'teacher'),($2,'Other teacher','other-teacher@example.test',$4,'teacher'),
      ($3,'Fixture student','student@example.test',$4,'student')`,[teacher,other,student,hash]);
    await db.query("INSERT INTO employees(user_id) VALUES ($1),($2)",[teacher,other]);
    await db.query("INSERT INTO students(user_id) VALUES ($1)",[student]);
    await db.query(`INSERT INTO semesters(id,code,title,starts_on,ends_on) VALUES
      ($1,'ATT-TEST','Attendance test semester',current_date-10,current_date+20)`,[semester]);
    await db.exec("INSERT INTO courses(code,title,credits) VALUES ('ATT-101','Attendance course',3)");
    await db.query(`INSERT INTO course_sections(id,semester_id,course_code,section_code,teacher_id,capacity) VALUES
      ($1,$2,'ATT-101','A',$3,30)`,[section,semester,teacher]);
    await db.query(`INSERT INTO enrollments(id,student_id,section_id,status,enrolled_at) VALUES
      ($1,$2,$3,'enrolled',now()-interval '2 days')`,[enrollment,student,section]);
    const [{date}]=(await db.query("SELECT (now() AT TIME ZONE 'Asia/Dhaka')::date::text AS date")).rows;
    return {password,semester,section,enrollment,date};
  } finally {
    await db.close();
  }
}

async function withApplication(directory,run) {
  const server=spawn(process.execPath,[join("node_modules","next","dist","bin","next"),"start","-p","0","-H","127.0.0.1"],{
    env:{...process.env,DATABASE_URL:"",PGLITE_DATA_DIR:directory,DEMO_ACCOUNTS:"true",BOOTSTRAP_ADMIN_EMAIL:"",BOOTSTRAP_ADMIN_PASSWORD:"",
      APP_ORIGIN:"",SESSION_COOKIE_SECURE:"false",AUTH_REQUIRE_EMAIL_VERIFICATION:"false",ERP_WORKFLOW_MAIL_ENABLED:"false",NEXT_TELEMETRY_DISABLED:"1"},
    stdio:["ignore","pipe","pipe"],windowsHide:true,
  });
  const closed=new Promise(resolve=>server.once("close",resolve));
  let diagnostics="",timeout;
  server.stderr.on("data",chunk=>{diagnostics+=chunk;});
  try {
    const base=await new Promise((resolve,reject)=>{
      timeout=setTimeout(()=>reject(new Error("The isolated attendance application did not start.")),20000);
      server.once("error",reject);
      server.once("exit",()=>reject(new Error(`The isolated attendance application exited during startup.\n${diagnostics}`)));
      server.stdout.on("data",chunk=>{
        diagnostics+=chunk;
        const local=diagnostics.match(/Local:\s+(http:\/\/127\.0\.0\.1:\d+)/);
        if (local) resolve(local[1]);
      });
    });
    await run(base);
  } finally {
    clearTimeout(timeout);
    if (server.pid&&server.exitCode===null) server.kill();
    await closed;
  }
}

test("The assigned teacher records sessions and academic officers approve attendance and corrections",{
  skip:process.env.ALLOW_PHASE4_ATTENDANCE_TESTS!=="1",timeout:180000,
},async()=>{
  const root=await realpath(tmpdir());
  const scratch=await mkdtemp(join(root,"alderwick-attendance-test-"));
  try {
    const directory=join(scratch,"database");
    const fixture=await prepare(directory);
    await withApplication(directory,async base=>{
      async function request(path,{method="GET",cookie,body}={},expected=200) {
        const response=await fetch(new URL(`/api/${path}`,base),{method,headers:{...(cookie?{cookie}:{}),...(body?{"Content-Type":"application/json"}:{})},
          body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(25000)});
        const payload=await response.json();
        assert.equal(response.status,expected,`${method} /api/${path} ${payload.error??""}`);
        return {payload,cookie:response.headers.get("set-cookie")?.split(";")[0]};
      }
      const demo=await request("auth/demo");
      const signIn=async body=>(await request("auth/login",{method:"POST",body})).cookie;
      const teacher=await signIn({email:"teacher@example.test",password:fixture.password});
      const other=await signIn({email:"other-teacher@example.test",password:fixture.password});
      const student=await signIn({email:"student@example.test",password:fixture.password});
      const officer=await signIn(demo.payload.accounts.find(account=>account.role==="superadmin"));

      const action=(resource,method,cookie,body,expected=200)=>request(`academic-attendance/${resource}`,{method,cookie,body},expected);
      const sessionFields={sectionId:fixture.section,date:fixture.date};
      await action("sessions","POST",other,sessionFields,403);
      const {payload:{session}}=await action("sessions","POST",teacher,sessionFields,201);
      const {payload:{session:additional}}=await action("sessions","POST",teacher,sessionFields,201);
      assert.equal(session.sessionNumber,1);
      assert.equal(additional.sessionNumber,2);
      const mark={sessionId:session.id,marks:[{enrollmentId:fixture.enrollment,status:"absent"}],teacherPresence:"present"};
      await action("roster","PATCH",other,mark,403);
      await action("requests","POST",teacher,{kind:"submit",sessionId:session.id},409);
      await action("roster","PATCH",teacher,mark);
      const {payload:{request:approval}}=await action("requests","POST",teacher,{kind:"submit",sessionId:session.id},201);
      await action("requests","PATCH",teacher,{id:approval.id,decision:"approved"},403);
      await action("requests","PATCH",officer,{id:approval.id,decision:"approved"});
      await action("requests","PATCH",officer,{id:approval.id,decision:"approved"},409);

      const inbox=await request("notifications",{cookie:student});
      assert.ok(inbox.payload.items.some(item=>item.title==="Attendance below threshold"));
      const attendance=`academic-attendance/workspace?semesterId=${fixture.semester}&month=${fixture.date.slice(0,7)}`;
      const before=await request(attendance,{cookie:student});
      assert.equal(before.payload.statistics[0].percentage,"0.00");
      const {payload:{request:correction}}=await action("requests","POST",student,{
        kind:"correction",sessionId:session.id,enrollmentId:fixture.enrollment,status:"present",reason:"Review fixture attendance",
      },201);
      await action("requests","PATCH",officer,{id:correction.id,decision:"approved"});
      const after=await request(attendance,{cookie:student});
      assert.equal(after.payload.statistics[0].percentage,"100.00");
      const roster=await request(`academic-attendance/roster?sessionId=${session.id}`,{cookie:teacher});
      assert.equal(roster.payload.roster[0].status,"present");
      assert.ok(roster.payload.history.some(item=>item.previousStatus==="absent"&&item.nextStatus==="present"));
    });
  } finally {
    const directory=await realpath(scratch);
    assert.equal(dirname(directory),root);
    assert.ok(basename(directory).startsWith("alderwick-attendance-test-"));
    await rm(directory,{recursive:true,force:true});
  }
});
