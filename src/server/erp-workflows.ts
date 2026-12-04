import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import type { User } from "./auth";
import { database } from "./db";
import { academicScope,erpRows,requireAcademicManager,type ErpAccess,type ErpTransaction } from "./erp-scope";
import { readProfile } from "./erp-students";
import { field,HttpError,uuid } from "./http";
import { audit,notifications } from "./schema";
import { getSettings } from "./site-settings";

const titles={
  "student-profile":"Profile change", "student-record":"Academic record correction", "student-withdrawal":"Withdrawal",
  "student-transfer":"Program transfer", "student-graduation":"Graduation eligibility", "student-transcript":"Transcript request",
  "student-support":"Support request",
} as const;
type Action = keyof typeof titles;
type RequestRow = {
  id:string;action:Action;status:"pending"|"approved"|"declined";subjectId:string;name:string;requestedBy:string;
  proposal:Record<string,string>;resolution:string;createdAt:string;decidedAt:string|null;
};

export async function studentRequests(user:User,access:ErpAccess,scope:string|null) {
  const staff=scope==="office";
  if (staff && !access.manage && !access.departmentId && !access.facultyId) throw new HttpError(403,"Academic office access is required.");
  const where=staff?academicScope(access,sql`d.id`,sql`d.faculty_id`):sql`detail.subject_id=${user.id}`;
  const items=await erpRows<RequestRow>(await database(),sql`
    SELECT a.id,a.action,a.status,detail.subject_id AS "subjectId",u.name,detail.proposal,detail.resolution,
      a.created_at AS "createdAt",a.decided_at AS "decidedAt"
    FROM student_request_details detail JOIN administrative_approvals a ON a.id=detail.approval_id
    JOIN users u ON u.id=detail.subject_id LEFT JOIN students s ON s.user_id=u.id
    LEFT JOIN academic_programs p ON p.id=s.program_id LEFT JOIN departments d ON d.id=p.department_id
    WHERE ${where} ORDER BY (a.status='pending') DESC,a.created_at DESC LIMIT 200`);
  return {items,canDecide:staff && access.manage};
}

export async function requestStudentChange(user:User,access:ErpAccess,body:Record<string,unknown>) {
  const kind=field(body,"action",48) as Action;
  if (!Object.hasOwn(titles,kind)) throw new HttpError(400,"Choose a supported request type.");
  const db=await database();
  const [record]=await erpRows<{id:string}>(db,sql`SELECT user_id AS id FROM students WHERE user_id=${user.id}`);
  if (kind!=="student-support" && (!access.self || !record)) throw new HttpError(403,"An active student workspace is required.");
  const reason=field(body,"reason",1600,5);
  let detail:Record<string,string>={reason};
  if (kind==="student-profile") {
    const updates=body.profile;
    if (!updates || typeof updates!=="object" || Array.isArray(updates)) throw new HttpError(400,"Provide profile changes.");
    detail={...detail,...readProfile(updates as Record<string,unknown>)};
  }
  if (kind==="student-transfer") detail={...detail,
    programId:uuid(field(body,"programId",36)),batchId:uuid(field(body,"batchId",36)),semesterId:uuid(field(body,"semesterId",36))};
  if (kind==="student-record") {
    const examId=uuid(field(body,"examId",36));
    const [assessment]=await erpRows<{name:string}>(db,sql`SELECT x.name FROM results r
      JOIN examinations x ON x.id=r.examination_id JOIN enrollments e ON e.id=r.enrollment_id
      WHERE r.examination_id=${examId} AND e.student_id=${user.id} AND r.released_at IS NOT NULL`);
    if (!assessment) throw new HttpError(404,"Released assessment not found in your academic record.");
    detail={...detail,reference:assessment.name,examId};
  }
  if (kind==="student-support") detail={...detail,subject:field(body,"subject",120)};
  const id=randomUUID();
  await db.transaction(async tx=>{
    await tx.select({id:sql`id`}).from(sql`users`).where(sql`id=${user.id}`).for("update");
    if (kind!=="student-support") {
      const [pending]=await erpRows<{id:string}>(tx,sql`SELECT a.id FROM administrative_approvals a
        JOIN student_request_details d ON d.approval_id=a.id WHERE d.subject_id=${user.id} AND a.action=${kind} AND a.status='pending'`);
      if (pending) throw new HttpError(409,"A request of this type is already pending.");
    }
    await tx.execute(sql`INSERT INTO administrative_approvals(id,requested_by,action,resource_id,status)
      VALUES (${id},${user.id},${kind},${user.id},'pending')`);
    await tx.execute(sql`INSERT INTO student_request_details(approval_id,subject_id,proposal)
      VALUES (${id},${user.id},${JSON.stringify(detail)}::jsonb)`);
    await tx.insert(audit).values({id:randomUUID(),actorId:user.id,action:`${kind}.requested`,resourceId:id});
  });
  return {id,status:"pending"};
}

function emailSettings() {
  if (process.env.ERP_WORKFLOW_MAIL_ENABLED!=="true") return null;
  const secret=process.env.AUTH_MAIL_WEBHOOK_SECRET;
  try {
    const endpoint=new URL(process.env.AUTH_MAIL_WEBHOOK_URL||"");
    return secret && endpoint.protocol==="https:" && !endpoint.username && !endpoint.password?{endpoint,secret}:null;
  } catch {return null;}
}

export async function erpNotice(tx:ErpTransaction,recipient:string,title:string,body:string) {
  const [{enabled}]=await erpRows<{enabled:boolean}>(tx,sql`SELECT coalesce((SELECT (value->>'notificationsEnabled')::boolean
    FROM university_settings LIMIT 1),true) AS enabled`);
  if (!enabled) return;
  await tx.insert(notifications).values({id:randomUUID(),userId:recipient,title,body});
  if (emailSettings()) {
    const [storage]=await erpRows<{ready:boolean}>(tx,sql`SELECT EXISTS(SELECT 1 FROM schema_migrations WHERE version=12) AS ready`);
    if (storage.ready) await tx.execute(sql`INSERT INTO erp_email_outbox(id,recipient_id,title,body)
      SELECT ${randomUUID()},id,${title},${body} FROM users WHERE id=${recipient} AND NOT demo`);
  }
}

export async function deliverErpMail() {
  const delivery=emailSettings();
  if (!delivery) return {configured:false,delivered:0,pending:0};
  const db=await database();
  const mail=await db.transaction(tx=>erpRows<{id:string;email:string;title:string;body:string}>(tx,sql`
    WITH queued AS (SELECT message.id FROM erp_email_outbox message
      WHERE delivered_at IS NULL AND next_attempt_at<=now() ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 10)
    UPDATE erp_email_outbox msg SET attempts=attempts+1,next_attempt_at=now()+interval '5 minutes'
    FROM queued,users u WHERE msg.id=queued.id AND u.id=msg.recipient_id
    RETURNING msg.id,u.email,msg.title,msg.body`));
  const {emailFrom}=await getSettings();
  const result=await Promise.all(mail.map(async ({id,email,title,body})=>{
    try {
      const response=await fetch(delivery.endpoint,{method:"POST",redirect:"error",signal:AbortSignal.timeout(7000),
        headers:{"Content-Type":"application/json",Authorization:"Bearer "+delivery.secret,"Idempotency-Key":id},
        body:JSON.stringify({to:email,template:"erp-workflow-update",title,body,...(emailFrom?{from:emailFrom}:{})})});
      if (!response.ok) return false;
      await db.execute(sql`UPDATE erp_email_outbox SET delivered_at=now() WHERE id=${id}`);
      return true;
    } catch {return false;}
  }));
  const [count]=await erpRows<{pending:number}>(db,sql`SELECT count(*)::int AS pending FROM erp_email_outbox WHERE delivered_at IS NULL`);
  return {configured:true,delivered:result.filter(Boolean).length,pending:count.pending};
}

async function recordDecision(tx:ErpTransaction,user:User,id:string,kind:string,title:string,detail:string,certificate:string|null=null) {
  await tx.execute(sql`INSERT INTO student_official_records(id,student_id,kind,title,detail,certificate_reference,created_by)
    VALUES (${randomUUID()},${id},${kind},${title},${detail},${certificate},${user.id})`);
}

export async function decideStudentRequest(user:User,access:ErpAccess,body:Record<string,unknown>) {
  requireAcademicManager(access);
  const id=uuid(field(body,"id",36));
  const decision=field(body,"decision",12);
  if (decision!=="approved" && decision!=="declined") throw new HttpError(400,"Choose approval or decline.");
  const resolution=body.resolution===undefined?"":field(body,"resolution",1500,0);
  await (await database()).transaction(async tx=>{
    const [request]=await erpRows<RequestRow>(tx,sql`SELECT a.status,a.action,a.requested_by AS "requestedBy",d.subject_id AS "subjectId",d.proposal
      FROM administrative_approvals a JOIN student_request_details d ON d.approval_id=a.id WHERE a.id=${id} FOR UPDATE OF a`);
    if (!request) throw new HttpError(404,"Request not found.");
    if (request.status!=="pending") throw new HttpError(409,"This request already has a decision.");
    if (request.requestedBy===user.id) throw new HttpError(403,"Another academic officer must review this request.");
    const student=request.subjectId;
    const kind=request.action;
    if (decision==="approved" && kind!=="student-support") {
      const [record]=await erpRows<{status:string;programId:string|null;studentNumber:string|null}>(tx,sql`
        SELECT status,program_id AS "programId",student_number AS "studentNumber" FROM students WHERE user_id=${student} FOR UPDATE`);
      if (!record) throw new HttpError(404,"Student record not found.");
      if (kind==="student-profile") {
        const {reason: _reason,...profile}=request.proposal;
        void _reason;
        await tx.execute(sql`INSERT INTO student_profiles(student_id,details) VALUES (${student},${JSON.stringify(profile)}::jsonb)
          ON CONFLICT(student_id) DO UPDATE SET details=student_profiles.details || excluded.details,updated_at=now()`);
      } else if (kind==="student-record") {
        if (!resolution) throw new HttpError(400,"Record the approved correction.");
        const examId=request.proposal.examId;
        if (!examId) throw new HttpError(409,"A released assessment is required for this correction.");
        const [mark]=await erpRows<{enrollmentId:string;mark:string;maximum:string}>(tx,sql`SELECT r.enrollment_id AS "enrollmentId",r.mark::text,x.maximum::text
          FROM results r JOIN examinations x ON x.id=r.examination_id JOIN enrollments e ON e.id=r.enrollment_id
          WHERE r.examination_id=${examId} AND e.student_id=${student} AND r.released_at IS NOT NULL FOR UPDATE OF r`);
        if (!mark) throw new HttpError(409,"The released assessment is no longer available.");
        const corrected=typeof body.correctedMark==="number"?body.correctedMark:Number(field(body,"correctedMark",14));
        if (!Number.isFinite(corrected) || corrected<0 || corrected>Number(mark.maximum) || Math.round(corrected*100)/100!==corrected) {
          throw new HttpError(400,`Enter a corrected mark from 0 to ${mark.maximum}, with up to two decimal places.`);
        }
        await tx.execute(sql`UPDATE results SET mark=${corrected} WHERE examination_id=${examId} AND enrollment_id=${mark.enrollmentId}`);
        await recordDecision(tx,user,student,"academic",`Correction · ${request.proposal.reference}`,`Mark changed from ${mark.mark} to ${corrected}. ${resolution}`);
      } else if (kind==="student-withdrawal") {
        if (!["active","leave"].includes(record.status)) throw new HttpError(409,"Only active or leave-status students may withdraw.");
        await tx.execute(sql`UPDATE students SET status='withdrawn' WHERE user_id=${student}`);
        await tx.execute(sql`UPDATE enrollments SET status='withdrawn' WHERE student_id=${student} AND status='enrolled'`);
        await recordDecision(tx,user,student,"status","Withdrawal",resolution||request.proposal.reason);
      } else if (kind==="student-transfer") {
        const {programId,batchId,semesterId}=request.proposal;
        const [term]=await erpRows<{id:string}>(tx,sql`SELECT s.id FROM semesters s JOIN academic_batches b ON b.session_id=s.session_id
          WHERE s.id=${semesterId} AND b.id=${batchId} AND b.program_id=${programId}`);
        if (!term || record.status!=="active") throw new HttpError(409,"An active student and compatible program, batch and term are required.");
        const [active]=await erpRows<{id:string}>(tx,sql`SELECT id FROM enrollments WHERE student_id=${student} AND status='enrolled' LIMIT 1`);
        if (active) throw new HttpError(409,"Resolve active course registrations before transferring the student.");
        await tx.execute(sql`UPDATE students SET program_id=${programId},batch_id=${batchId},semester_id=${semesterId} WHERE user_id=${student}`);
        await recordDecision(tx,user,student,"status","Program transfer",resolution||request.proposal.reason);
      } else if (kind==="student-graduation") {
        const [credits]=await erpRows<{eligible:boolean}>(tx,sql`
          WITH selected AS (SELECT id,credit_requirement FROM curricula WHERE program_id=${record.programId}::uuid
            AND status='approved' AND (effective_on IS NULL OR effective_on<=current_date) ORDER BY version DESC LIMIT 1),
          completed AS (SELECT DISTINCT cs.course_code FROM enrollments e JOIN course_sections cs ON cs.id=e.section_id
            WHERE e.student_id=${student} AND e.status='completed' AND e.grade_released_at IS NOT NULL AND e.final_grade_points>0)
          SELECT coalesce((SELECT coalesce(sum(c.credits),0) FROM completed done JOIN courses c ON c.code=done.course_code
              JOIN curriculum_courses cc ON cc.course_code=c.code JOIN selected plan ON plan.id=cc.curriculum_id)
            >=coalesce((SELECT credit_requirement FROM selected),p.credits),false)
            AND EXISTS (SELECT 1 FROM selected) AND NOT EXISTS (SELECT 1 FROM curriculum_courses cc JOIN selected plan ON plan.id=cc.curriculum_id
              WHERE cc.course_type='core' AND NOT EXISTS (SELECT 1 FROM completed done WHERE done.course_code=cc.course_code))
            AND NOT EXISTS (SELECT 1 FROM enrollments
                WHERE student_id=${student} AND status='enrolled') AS eligible
          FROM academic_programs p WHERE id=${record.programId}::uuid`);
        if (record.status!=="active" || !credits?.eligible) throw new HttpError(409,"Graduation requires an active student with completed program credits and no active registrations.");
        await tx.execute(sql`UPDATE students SET status='completed' WHERE user_id=${student}`);
        await recordDecision(tx,user,student,"status","Graduation eligibility approved",resolution||"Program credit requirement satisfied.");
      } else if (kind==="student-transcript") {
        await recordDecision(tx,user,student,"transcript","Official transcript request fulfilled",resolution||"Approved academic record available in the student workspace.");
      }
    }
    await tx.execute(sql`UPDATE administrative_approvals SET status=${decision},decided_by=${user.id},decided_at=now() WHERE id=${id}`);
    await tx.execute(sql`UPDATE student_request_details SET resolution=${resolution} WHERE approval_id=${id}`);
    await tx.insert(audit).values({id:randomUUID(),actorId:user.id,action:`${kind}.${decision}`,resourceId:id});
    await erpNotice(tx,student,`${titles[kind]} ${decision}`,"Open your university requests to view the decision.");
  });
  return {id,status:decision};
}

export async function addStudentRecord(user:User,access:ErpAccess,body:Record<string,unknown>) {
  requireAcademicManager(access);
  const student=uuid(field(body,"studentId",36));
  const kind=field(body,"kind",30);
  if (!["academic","disciplinary","certificate","transcript","status"].includes(kind)) throw new HttpError(400,"Select a valid type of record.");
  const title=field(body,"title",180);
  const detail=field(body,"detail",2000);
  return (await database()).transaction(async tx=>{
    const [record]=await erpRows<{status:string}>(tx,sql`SELECT status FROM students WHERE user_id=${student} FOR UPDATE`);
    if (!record) throw new HttpError(404,"Student record not found.");
    const reference=kind==="certificate"?`AU-${randomUUID().replaceAll("-","").toUpperCase()}`:null;
    if (reference) await tx.execute(sql`INSERT INTO public_certificates(reference,award,issued_on,status,demo)
      SELECT ${reference},${title},current_date::text,'valid',demo FROM users WHERE id=${student}`);
    await recordDecision(tx,user,student,kind,title,detail,reference);
    await tx.insert(audit).values({id:randomUUID(),actorId:user.id,action:`student.record-${kind}`,resourceId:student});
    return {reference};
  });
}

export async function updateStudentStatus(user:User,access:ErpAccess,body:Record<string,unknown>) {
  requireAcademicManager(access);
  const student=uuid(field(body,"studentId",36));
  const status=field(body,"status",12);
  const reason=field(body,"reason",1200,5);
  if (status!=="active"&&status!=="leave") throw new HttpError(400,"Select active or leave status.");
  return (await database()).transaction(async tx=>{
    const [record]=await erpRows<{status:string}>(tx,sql`SELECT status FROM students WHERE user_id=${student} FOR UPDATE`);
    if (!record) throw new HttpError(404,"Student record not found.");
    if (record.status===status) return {id:student,status};
    if (record.status!=="active"&&record.status!=="leave") throw new HttpError(409,"This status change requires formal academic approval.");
    if (status==="leave") {
      const [active]=await erpRows(tx,sql`SELECT id FROM enrollments WHERE student_id=${student} AND status='enrolled' LIMIT 1`);
      if (active) throw new HttpError(409,"Resolve active registrations before placing the student on leave.");
    }
    await tx.execute(sql`UPDATE students SET status=${status} WHERE user_id=${student}`);
    await recordDecision(tx,user,student,"status",status==="leave"?"Leave recorded":"Active status restored",reason);
    await tx.insert(audit).values({id:randomUUID(),actorId:user.id,action:`student.status-${status}`,resourceId:student});
    await erpNotice(tx,student,"Academic status updated","Open your student record for your current academic status.");
    return {id:student,status};
  });
}
