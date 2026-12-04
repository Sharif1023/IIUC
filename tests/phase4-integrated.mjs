import assert from "node:assert/strict";
import { execFileSync,spawn } from "node:child_process";
import { randomBytes,randomUUID } from "node:crypto";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { mkdtemp,readFile,realpath,rm } from "node:fs/promises";
import { createServer } from "node:https";
import { tmpdir } from "node:os";
import { basename,dirname,join } from "node:path";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { chromium } from "playwright-core";
import sharp from "sharp";
import { academicErpMigration } from "../src/server/migration-erp-academic.ts";
import { admissionErpMigration } from "../src/server/migration-erp-admissions.ts";
import { registrationErpMigration } from "../src/server/migration-erp-registration.ts";
import { studentErpMigration } from "../src/server/migration-erp-students.ts";

async function withApplication(directory,run,settings={}) {
  const child=spawn(process.execPath,[join("node_modules","next","dist","bin","next"),"start","-p","0","-H","127.0.0.1"],{
    env:{...process.env,DATABASE_URL:"",PGLITE_DATA_DIR:directory,DEMO_ACCOUNTS:"true",APP_ORIGIN:"",SESSION_COOKIE_SECURE:"false",
      BOOTSTRAP_ADMIN_EMAIL:"",BOOTSTRAP_ADMIN_PASSWORD:"",AUTH_REQUIRE_EMAIL_VERIFICATION:"false",AUTH_APPLICANT_REGISTRATION:"true",
      AUTH_DEMO_DELIVERY:"false",AUTH_MAIL_WEBHOOK_URL:"",AUTH_MAIL_WEBHOOK_SECRET:"",ERP_WORKFLOW_MAIL_ENABLED:"false",NEXT_TELEMETRY_DISABLED:"1",...settings},
    stdio:["ignore","pipe","pipe"],windowsHide:true,
  });
  const closed=new Promise(resolve=>child.once("close",resolve));
  let output="",timeout;
  child.stderr.on("data",chunk=>{output+=chunk;});
  try {
    const base=await new Promise((resolve,reject)=>{
      timeout=setTimeout(()=>reject(new Error("The isolated ERP server did not start.")),30000);
      child.once("error",reject);
      child.once("exit",()=>reject(new Error(`The isolated ERP server exited.\n${output}`)));
      child.stdout.on("data",chunk=>{
        output+=chunk;
        const address=output.match(/Local:\s+(http:\/\/127\.0\.0\.1:\d+)/);
        if (address) resolve(address[1]);
      });
    });
    const request=async(path,{method="GET",cookie,body,contentType,expected=200}={})=>{
      const response=await fetch(new URL(`/api/${path}`,base),{
        method,headers:{...(cookie?{cookie}:{}),...(body?{"Content-Type":contentType||"application/json"}:{})},
        body:contentType?body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(40000),
      });
      const result=await (response.headers.get("content-type")?.includes("application/json")?response.json():response.text());
      assert.equal(response.status,expected,`${method} /api/${path} ${result?.error??""}`);
      return {result,cookie:response.headers.get("set-cookie")?.split(";")[0],headers:response.headers};
    };
    await run(request,base);
  } finally {
    clearTimeout(timeout);
    if (child.pid&&child.exitCode===null) child.kill();
    await closed;
  }
}

async function upgrade(directory) {
  const db=await PGlite.create(directory);
  try {
    const {rows}=await db.query("SELECT version FROM schema_migrations ORDER BY version");
    assert.deepEqual(rows.map(row=>row.version),[1,2,3,4,5,6,7,8]);
    await db.transaction(async tx=>{
      for(const migration of [academicErpMigration,admissionErpMigration,registrationErpMigration,studentErpMigration]) {
        for(const statement of migration.statements) await tx.exec(statement);
        await tx.query("INSERT INTO schema_migrations(version) VALUES ($1)",[migration.version]);
      }
    });
  } finally {await db.close();}
}

const isoDay=(offset=0)=>new Date(Date.now()+offset*86400000).toISOString().slice(0,10);
const isoTime=(offset=0)=>new Date(Date.now()+offset*86400000).toISOString();

async function startMailReceiver(scratch) {
  const key=join(scratch,"workflow.key"),cert=join(scratch,"workflow.crt");
  execFileSync(process.env.QA_OPENSSL_PATH||"openssl",["req","-x509","-newkey","rsa:2048","-nodes","-days","1","-subj","/CN=127.0.0.1",
    "-addext","subjectAltName=IP:127.0.0.1","-keyout",key,"-out",cert],{stdio:"ignore"});
  const secret=randomBytes(32).toString("base64url"), messages=new Map();
  const server=createServer({key:await readFile(key),cert:await readFile(cert)},async(request,response)=>{
    const id=request.headers["idempotency-key"];
    if(request.url!=="/workflow"||request.method!=="POST"||request.headers.authorization!==`Bearer ${secret}`||!id) {
      response.writeHead(403).end();return;
    }
    const chunks=[];
    for await(const chunk of request) chunks.push(chunk);
    const message=JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!message.to.endsWith("@example.test")||message.template!=="erp-workflow-update") {response.writeHead(422).end();return;}
    messages.set(id,message);
    response.writeHead(204).end();
  });
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  const settings={AUTH_MAIL_WEBHOOK_URL:`https://127.0.0.1:${server.address().port}/workflow`,AUTH_MAIL_WEBHOOK_SECRET:secret,
    NODE_EXTRA_CA_CERTS:cert,NODE_TLS_REJECT_UNAUTHORIZED:"1",ERP_WORKFLOW_MAIL_ENABLED:"true"};
  return {server,messages,settings};
}

async function verifyPortal(base,student,teacher,studentNumber,sectionId) {
  const fallback="C:/Program Files/Google/Chrome/Application/chrome.exe";
  const executablePath=process.env.CHROME_PATH || (existsSync(fallback)?fallback:undefined);
  const browser=await chromium.launch({headless:true,executablePath});
  try {
    async function open(cookie,path) {
      const context=await browser.newContext({viewport:{width:390,height:844}});
      const split=cookie.indexOf("=");
      await context.addCookies([{name:cookie.slice(0,split),value:cookie.slice(split+1),url:base,httpOnly:true}]);
      const page=await context.newPage();
      await page.goto(new URL(path,base).href);
      return page;
    }
    const studentPage=await open(student,"/portal/student-records");
    await studentPage.getByRole("heading",{name:"Student profile",exact:true}).waitFor();
    await studentPage.getByRole("button",{name:"Student ID card"}).click();
    await studentPage.getByRole("dialog").getByText(studentNumber,{exact:true}).waitFor();
    assert.equal(await studentPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await studentPage.goto(new URL("/portal/teaching",base).href);
    await studentPage.getByText("Service unavailable",{exact:true}).waitFor();
    const teacherPage=await open(teacher,"/portal/teaching");
    await teacherPage.getByRole("heading",{name:"Teaching workspace",exact:true}).waitFor();
    await teacherPage.getByLabel("Course section").selectOption(sectionId);
    const roster=teacherPage.getByRole("table",{name:"Section roster"});
    await roster.getByText("ERP lifecycle fixture",{exact:true}).waitFor();
    await teacherPage.getByRole("table",{name:"Assignment submissions"}).getByText("An integrated assignment response.",{exact:true}).waitFor();
    assert.equal(await teacherPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  } finally {await browser.close();}
}

async function verifyFormalAdmissions(request,{admin,teacher,unrelated,sessionId,programId,batchId,semesterId,sectionId}) {
  const action=(resource,body,cookie=admin,expected=200,method="POST")=>request(`admissions/${resource}`,{method,body,cookie,expected});
  const {result:{id:admissionSessionId}}=await action("sessions",{academicSessionId:sessionId,name:"Integration intake",
    opensAt:isoTime(-1),closesAt:isoTime(4)},admin,201);
  const {result:{id:intakeId}}=await action("intakes",{sessionId:admissionSessionId,programId,batchId,semesterId,seats:1,
    minimumScore:70,feeMinor:150000,requiredDocuments:["photo","transcript"],eligibility:"Review submitted qualifications."},admin,201);
  await action("publish",{sessionId:admissionSessionId,published:true});
  await action("test",{intakeId,name:"Integration entrance test",startsAt:isoTime(3),location:"Test room",instructions:"Bring your admit card."});
  const candidate={email:`candidate-${randomUUID()}@example.test`,password:`Admission fixture ${randomUUID()}`};
  const registration=await request("auth/register",{method:"POST",body:{...candidate,name:"Admission integration fixture"},expected:201});
  const applicant=registration.cookie, accountId=registration.result.user.id;
  const {result:{intakes}}=await request("admissions/workspace",{cookie:applicant});
  const intake=intakes.find(item=>item.id===intakeId);
  assert.ok(intake?.open);
  await request("applications",{method:"POST",cookie:applicant,body:{programSlug:intake.slug,statement:"Legacy path must use the published intake."},expected:409});
  const {result:{id}}=await action("apply",{intakeId},applicant,201);
  await action("application",{id,phone:"+880 1700000000",guardian:"Sample contact",education:"Completed secondary education",
    results:"Verified examination history for this fixture",statement:"Please consider my full application for this intake."},applicant,200,"PATCH");
  await action("submit",{id},applicant,409);
  const photo=await sharp({create:{width:3,height:3,channels:3,background:"#2d5967"}}).png().toBuffer();
  const transcript=Buffer.from("%PDF-1.4\n% Synthetic transcript used only by the integration test\n%%EOF\n");
  for (const [kind,body,contentType] of [["photo",photo,"image/png"],["transcript",transcript,"application/pdf"]]) {
    await request(`admissions/${id}/documents/${kind}`,{method:"PUT",cookie:applicant,body,contentType,expected:201});
  }
  await request(`admissions/${id}/documents/transcript`,{expected:401});
  await request(`admissions/${id}/documents/transcript`,{cookie:unrelated,expected:404});
  const privateDocument=await request(`admissions/${id}/documents/transcript`,{cookie:applicant});
  assert.match(privateDocument.headers.get("content-type"),/application\/pdf/);
  assert.match(privateDocument.headers.get("cache-control"),/no-store/);
  await action("submit",{id},applicant);
  const card=await request(`admissions/admit-card?id=${id}`,{cookie:applicant});
  assert.match(card.result,/Integration entrance test/);
  await request(`applications/${id}`,{method:"PATCH",cookie:admin,body:{status:"approved"},expected:409});
  await action("offer",{id,score:80,terms:"Present original documents at enrollment.",expiresAt:isoTime(2)},admin,409);
  for (const kind of ["photo","transcript"]) await action("verify-document",{id,kind});
  await action("offer",{id,score:60,terms:"Below the published threshold.",expiresAt:isoTime(2)},admin,409);
  const application=async()=>(await request("admissions/workspace",{cookie:applicant})).result.applications.find(item=>item.id===id);
  await action("results",{intakeId},admin,409);
  await action("score",{id,score:80});
  await action("waitlist",{id,waitlisted:true});
  assert.equal((await application()).score,null);
  await action("results",{intakeId});
  const ranked=await application();
  assert.equal(ranked.resultsPublished,true);
  assert.equal(ranked.meritPosition,1);
  assert.equal(Number(ranked.score),80);
  assert.ok(ranked.waitlistedAt);
  await action("score",{id,score:81},admin,409);
  await action("offer",{id,score:81,terms:"The offer must use the published score.",expiresAt:isoTime(2)},admin,409);
  await action("offer",{id,score:80,terms:"Present original documents at enrollment.",expiresAt:isoTime(2)});
  assert.match((await request(`admissions/offer-letter?id=${id}`,{cookie:applicant})).result,/Admissions offer/);
  await action("accept",{id},applicant,409);
  await action("payment",{id,reference:"FORMAL-FEE-RECEIPT",amountMinor:150000},teacher,403);
  await action("payment",{id,reference:"FORMAL-FEE-RECEIPT",amountMinor:150000});
  const [first,second]=await Promise.all([action("accept",{id},applicant),action("accept",{id},applicant)]);
  assert.equal(first.result.studentNumber,second.result.studentNumber);
  const current=await request("auth/me",{cookie:applicant});
  assert.equal(current.result.user.id,accountId);
  assert.ok(current.result.user.roles.includes("student"));
  const profile=await request("student-records/self",{cookie:applicant});
  assert.equal(profile.result.student.applicationId,id);
  assert.equal(profile.result.student.studentNumber,first.result.studentNumber);
  assert.equal(profile.result.student.batchId,batchId);
  assert.ok(profile.result.payments.some(item=>item.reference==="FORMAL-FEE-RECEIPT"));

  const registrationCourse=await request("academic-registration/enrollments",{method:"POST",cookie:applicant,
    body:{semesterId,sectionIds:[sectionId]},expected:201});
  const enrollmentId=registrationCourse.result.enrollments[0].id;
  const date=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Dhaka",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const {result:{session}}=await request("academic-attendance/sessions",{method:"POST",cookie:teacher,body:{sectionId,date},expected:201});
  const {result:{roster}}=await request(`academic-attendance/roster?sessionId=${session.id}`,{cookie:teacher});
  assert.ok(roster.some(item=>item.enrollmentId===enrollmentId));
  const marks=roster.map(item=>({enrollmentId:item.enrollmentId,status:item.enrollmentId===enrollmentId?"present":"excused"}));
  await request("academic-attendance/roster",{method:"PATCH",cookie:teacher,body:{sessionId:session.id,marks,teacherPresence:"present"}});
  const approval=await request("academic-attendance/requests",{method:"POST",cookie:teacher,body:{kind:"submit",sessionId:session.id},expected:201});
  await request("academic-attendance/requests",{method:"PATCH",cookie:admin,body:{id:approval.result.request.id,decision:"approved"}});
  const attendance=await request(`academic-attendance/workspace?semesterId=${semesterId}&month=${date.slice(0,7)}`,{cookie:applicant});
  assert.equal(attendance.result.statistics[0].percentage,"100.00");
}

test("Additive Phase 4 upgrade connects student records, course registration, teaching and academic decisions",{
  skip:process.env.ALLOW_PHASE4_INTEGRATION_TESTS!=="1",timeout:240000,
},async t=>{
  const temp=await realpath(tmpdir());
  const scratch=await mkdtemp(join(temp,"alderwick-erp-integration-"));
  const directory=join(scratch,"database");
  const studentLogin={email:`registrar-fixture-${randomUUID()}@example.test`,password:`Registrar test ${randomUUID()}`};
  let applicantId,applicantCookie,draftId;
  let mail;
  try {
    await withApplication(directory,async request=>{
      const {result:{items}}=await request("content?section=academics&kind=program");
      const registration=await request("auth/register",{
        method:"POST",body:{...studentLogin,name:"ERP lifecycle fixture"},expected:201,
      });
      applicantId=registration.result.user.id;applicantCookie=registration.cookie;
      const draft=await request("applications",{method:"POST",cookie:applicantCookie,
        body:{programSlug:items[0].slug,statement:"Existing application before Phase 4 upgrade."},expected:201});
      draftId=draft.result.item.id;
    });
    await upgrade(directory);
    if (process.env.ALLOW_PHASE4_WORKFLOW_MAIL_TESTS==="1") mail=await startMailReceiver(scratch);
    await withApplication(directory,async (request,base)=>{
      assert.equal((await request("auth/me",{cookie:applicantCookie})).result.user.id,applicantId);
      assert.ok((await request("applications?scope=own",{cookie:applicantCookie})).result.items.some(item=>item.id===draftId));
      const {result:{accounts}}=await request("auth/demo");
      const adminLogin=accounts.find(item=>item.role==="superadmin");
      const admin=(await request("auth/login",{method:"POST",body:adminLogin})).cookie;
      const ready=await request("erp/availability",{cookie:admin});
      assert.deepEqual(ready.result,{academics:true,admissions:true,attendance:true,registration:true,records:true});
      const academic=(resource,body,expected=201)=>request(`academic/${resource}`,{cookie:admin,method:"POST",body,expected});
      const {result:references}=await request("academic/references",{cookie:admin});
      const program=references.programs.find(item=>item.departmentId);
      assert.ok(program);
      const startsOn=isoDay(-45),endsOn=isoDay(70);
      const {result:{id:yearId}}=await academic("years",{code:"ERP-YEAR",title:"Integration year",startsOn,endsOn});
      const {result:{id:sessionId}}=await academic("sessions",{yearId,code:"ERP-SESSION",title:"Integration session",startsOn,endsOn});
      const {result:{id:semesterId}}=await academic("semesters",{sessionId,termCode:"ONE",code:"ERP-TERM",title:"Integration semester",
        startsOn:isoDay(-7),endsOn:isoDay(60),registrationOpensAt:isoTime(-1),registrationClosesAt:isoTime(4),creditLimit:6});
      const {result:{id:batchId}}=await academic("batches",{programId:program.id,sessionId,code:"ERP-BATCH",title:"Integration batch"});
      const teacherLogin={email:`teacher-${randomUUID()}@example.test`,password:`ERP instructor ${randomUUID()}`};
      const teacherAccount=await request("administration/users",{method:"POST",cookie:admin,body:{...teacherLogin,name:"ERP instructor",roles:["teacher"]},expected:201});
      const teacherId=teacherAccount.result.item.id;
      await academic("affiliations",{id:teacherId,departmentId:program.departmentId},200);
      const teacher=(await request("auth/login",{method:"POST",body:teacherLogin})).cookie;
      const codes=["QA-BASE","QA-ADV","QA-HEAVY","QA-ALT"];
      for (const [index,code] of codes.entries()) await academic("courses",{code,title:`Integration ${code}`,departmentId:program.departmentId,
        credits:index===2?4:3,courseType:index===0?"core":"elective",status:"active",prerequisites:index===1?[codes[0]]:[]});
      const {result:{id:curriculumId}}=await academic("curricula",{programId:program.id,title:"Integration curriculum",creditRequirement:6,
        courses:codes.map((courseCode,index)=>({courseCode,term:"ONE",courseType:index===0?"core":"elective"}))});
      await academic("curricula",{id:curriculumId,action:"approve"},200);
      const sections=[];
      for(const [index,courseCode] of codes.entries()) sections.push((await academic("sections",{semesterId,courseCode,sectionCode:"A",capacity:index===0?1:10,
        ...(index===0?{teacherId}:{})})).result.id);
      const firstRoom=(await academic("classrooms",{campusId:references.campuses[0].id,code:"ERP-ROOM-A",name:"Room A",capacity:20,active:true})).result.id;
      const secondRoom=(await academic("classrooms",{campusId:references.campuses[0].id,code:"ERP-ROOM-B",name:"Room B",capacity:20,active:true})).result.id;
      await academic("schedules",{sectionId:sections[0],classroomId:firstRoom,weekday:1,startsAt:"09:00",endsAt:"10:00"});
      await academic("schedules",{sectionId:sections[3],classroomId:secondRoom,weekday:1,startsAt:"09:30",endsAt:"10:30"});

      const registration={students:[{email:studentLogin.email,name:"ERP lifecycle fixture",programId:program.id,semesterId,batchId}]};
      const register=()=>request("student-records/directory",{method:"POST",cookie:admin,body:registration,expected:201});
      const first=(await register()).result.items[0];
      assert.equal(first.id,applicantId);
      assert.match(first.studentNumber,/^AU-S-/);
      assert.deepEqual((await register()).result.items[0],first);
      const student=(await request("auth/login",{method:"POST",body:studentLogin})).cookie;
      const self=()=>request("student-records/self",{cookie:student});
      assert.equal((await self()).result.student.studentNumber,first.studentNumber);
      const report=await request("student-records/export",{cookie:admin});
      assert.ok(report.result.includes(first.studentNumber));
      await request("student-records/directory",{cookie:student,expected:403});

      const enroll=(sectionId,expected=201)=>request("academic-registration/enrollments",{method:"POST",cookie:student,
        body:{semesterId,sectionIds:[sectionId]},expected});
      assert.match((await enroll(sections[1],409)).result.error,/prerequisites/i);
      const registered=await enroll(sections[0]);
      const enrollmentId=registered.result.enrollments[0].id;
      assert.match((await enroll(sections[0],409)).result.error,/already/i);
      const otherLogin={email:`other-erp-${randomUUID()}@example.test`,password:`ERP candidate ${randomUUID()}`};
      await request("student-records/directory",{method:"POST",cookie:admin,expected:201,body:{students:[{...otherLogin,name:"Other test student",programId:program.id,batchId,semesterId}]}});
      const otherStudent=(await request("auth/login",{method:"POST",body:otherLogin})).cookie;
      const capacity=await request("academic-registration/enrollments",{method:"POST",cookie:otherStudent,body:{semesterId,sectionIds:[sections[0]]},expected:409});
      assert.match(capacity.result.error,/full/i);
      assert.match((await enroll(sections[2],409)).result.error,/credit limit/i);
      assert.match((await enroll(sections[3],409)).result.error,/conflict/i);
      await academic("semesters",{id:semesterId,action:"window",creditLimit:6,registrationOpensAt:isoTime(-4),registrationClosesAt:isoTime(-2)},200);
      assert.match((await enroll(sections[3],409)).result.error,/closed/i);
      const registrationRequest=async kind=>(await request("academic-registration/requests",{method:"POST",cookie:student,
        body:{sectionId:sections[0],kind,reason:"Exercise a verified student registration change."},expected:201})).result.request.id;
      const resolveRegistration=(id,expected=200)=>request("academic-registration/requests",{method:"PATCH",cookie:admin,
        body:{id,decision:"approved"},expected});
      const dropId=await registrationRequest("drop");
      await resolveRegistration(dropId);
      const specialId=await registrationRequest("special");
      await resolveRegistration(specialId);
      await resolveRegistration(specialId,409);
      await academic("semesters",{id:semesterId,action:"window",creditLimit:6,registrationOpensAt:isoTime(-1),registrationClosesAt:isoTime(4)},200);

      const workspace=await request(`student-records/teaching?sectionId=${sections[0]}`,{cookie:teacher});
      assert.ok(workspace.result.roster.some(item=>item.id===enrollmentId));
      const {result:{id:assignment}}=await request("student-records/teaching",{method:"POST",cookie:teacher,expected:201,
        body:{sectionId:sections[0],kind:"assignment",title:"Integration assignment",instructions:"Write a short answer.",dueAt:isoTime(3)}});
      await request("student-records/learning",{method:"POST",cookie:student,expected:201,body:{resourceId:assignment,answer:"An integrated assignment response."}});
      const assessment=(action,fields,cookie=teacher,expected=201)=>request("student-records/assessments",{method:"POST",cookie,expected,
        body:{sectionId:sections[0],action,...fields}});
      const {result:{id:examId}}=await assessment("create-exam",{name:"Fixture assessment",maximum:100,startsAt:isoTime(5)});
      await assessment("record-mark",{examId,enrollmentId,mark:71});
      assert.equal((await self()).result.exams.find(item=>item.id===examId).mark,null);
      await assessment("release-mark",{examId,enrollmentId},teacher,403);
      await assessment("release-mark",{examId,enrollmentId},admin);
      assert.equal(Number((await self()).result.exams.find(item=>item.id===examId).mark),71);
      const requestChange=(body)=>request("student-records/requests",{method:"POST",cookie:student,body,expected:201});
      const decide=(id,body)=>request("student-records/requests",{method:"PATCH",cookie:admin,body:{id,decision:"approved",...body}});
      const correction=await requestChange({action:"student-record",examId,reason:"Review the recorded score against the marked script."});
      await decide(correction.result.id,{resolution:"Confirmed against marked script.",correctedMark:74});
      const profile=await requestChange({action:"student-profile",reason:"Update my student contact telephone number.",profile:{phone:"+880 1700000000"}});
      await decide(profile.result.id,{});
      await assessment("release-grade",{enrollmentId,gradePoints:3.5},admin);
      const detail=(await self()).result;
      assert.equal(Number(detail.exams.find(item=>item.id===examId).mark),74);
      assert.equal(detail.profile.phone,"+880 1700000000");
      assert.equal(detail.gpa,"3.50");
      assert.ok(detail.history.some(item=>item.detail.includes("Mark changed from")));
      const disciplinary=await request("student-records/record",{method:"POST",cookie:admin,expected:201,
        body:{studentId:applicantId,kind:"disciplinary",title:"Restricted test record",detail:"Only the registrar may see this fixture record."}});
      assert.equal(disciplinary.result.reference,null);
      assert.ok((await request(`student-records/record?studentId=${applicantId}`,{cookie:admin})).result.history.some(item=>item.kind==="disciplinary"));
      assert.ok((await self()).result.history.every(item=>item.kind!=="disciplinary"));
      const certificate=await request("student-records/record",{method:"POST",cookie:admin,expected:201,
        body:{studentId:applicantId,kind:"certificate",title:"Integration award",detail:"Synthetic certificate linked to this student."}});
      const publicCertificate=await request("certificates/verify",{method:"POST",body:{reference:certificate.result.reference}});
      assert.equal(publicCertificate.result.certificate.award,"Integration award");
      assert.deepEqual(Object.keys(publicCertificate.result.certificate).sort(),["award","demo","issuedOn","status"]);
      const graduation=await requestChange({action:"student-graduation",reason:"Check eligibility against the approved study plan."});
      await request("student-records/requests",{method:"PATCH",cookie:admin,body:{id:graduation.result.id,decision:"approved"},expected:409});
      const status=await request("student-records/directory",{method:"PATCH",cookie:admin,body:{studentId:applicantId,status:"leave",reason:"Academic leave approved."}});
      assert.equal(status.result.status,"leave");
      assert.equal((await self()).result.student.status,"leave");
      assert.ok((await request("applications?scope=own",{cookie:student})).result.items.some(item=>item.id===draftId));
      await t.test("Mobile student and instructor portals render connected records and enforce role boundaries",{
        skip:process.env.ALLOW_PHASE4_BROWSER_TESTS!=="1",
      },()=>verifyPortal(base,student,teacher,first.studentNumber,sections[0]));
      await t.test("A formal applicant uploads private documents and accepts an offer on the same account through course attendance",()=>
        verifyFormalAdmissions(request,{admin,teacher,unrelated:otherStudent,sessionId,programId:program.id,batchId,semesterId,sectionId:sections[0]}));
      await t.test("Academic decision emails reach the isolated HTTPS receiver once",{skip:!mail},async()=>{
        let delivered=0;
        for (let batch=0;batch<8;batch++) {
          const {result}=await request("student-records/workflow-mail",{method:"POST",cookie:admin,body:{}});
          assert.equal(result.configured,true);
          delivered+=result.delivered;
          if (!result.pending) break;
          assert.ok(result.delivered,"Queued workflow messages should be accepted by the test receiver.");
        }
        const {result}=await request("student-records/workflow-mail",{method:"POST",cookie:admin,body:{}});
        assert.deepEqual(result,{configured:true,delivered:0,pending:0});
        assert.equal(mail.messages.size,delivered);
        assert.ok([...mail.messages.values()].some(message=>message.to===studentLogin.email&&message.title==="Academic status updated"));
        assert.ok([...mail.messages.values()].some(message=>message.title==="Student enrollment confirmed"));
      });
    },mail?.settings);
  } finally {
    if (mail?.server.listening) await new Promise(resolve=>mail.server.close(resolve));
    const target=await realpath(scratch);
    assert.equal(dirname(target),temp);
    assert.ok(basename(target).startsWith("alderwick-erp-integration-"));
    await rm(target,{recursive:true,force:true});
  }
});
