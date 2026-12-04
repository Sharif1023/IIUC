import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import type { User } from "./auth";
import { applicationReviewers } from "./applications";
import { synchronizePublicationSchedule } from "./cms-schedule";
import { database } from "./db";
import { erpRows, type ErpTransaction } from "./erp-scope";
import { erpNotice } from "./erp-workflows";
import { field,HttpError,uuid } from "./http";
import { establishIdentity } from "./identity-store";
import { audit } from "./schema";
import { identityUserRoles } from "./schema-identity";

type Input=Record<string,unknown>;
export const admissionDocumentKinds=["photo","certificate","transcript","other"] as const;
export type AdmissionDocumentKind=typeof admissionDocumentKinds[number];

export function admissionId(body:Input,key="id") { return uuid(field(body,key,36)); }
export function admissionKind(value:unknown) {
  if (typeof value!=="string" || !admissionDocumentKinds.includes(value as AdmissionDocumentKind)) {
    throw new HttpError(400,"Choose a supported admissions document type.");
  }
  return value as AdmissionDocumentKind;
}

function instant(body:Input,key:string) {
  const value=field(body,key,32);
  if (!value.includes("T") || !/(?:Z|[+-]\d{2}:\d{2})$/.test(value) || !Number.isFinite(Date.parse(value))) {
    throw new HttpError(400,`Provide ${key} as a date and time with a time zone.`);
  }
  return new Date(value);
}

function numeric(body:Input,key:string,min:number,max:number,integer=false) {
  const raw=body[key];
  const value=typeof raw==="string" && raw.trim() ? Number(raw) : raw;
  if (typeof value!=="number" || !Number.isFinite(value) || value<min || value>max || (integer && !Number.isInteger(value))) {
    throw new HttpError(400,`Provide a valid ${key}.`);
  }
  return value;
}

async function log(tx:ErpTransaction,user:User,action:string,id:string) {
  await tx.insert(audit).values({id:randomUUID(),actorId:user.id,resourceId:id,action:`admissions.${action}`});
}

export async function createAdmissionSession(user:User,body:Input) {
  const id=randomUUID(),session=admissionId(body,"academicSessionId"),name=field(body,"name",120);
  const opens=instant(body,"opensAt"),closes=instant(body,"closesAt");
  if (closes<=opens) throw new HttpError(400,"Applications must close after they open.");
  await (await database()).transaction(async tx=>{
    const [record]=await erpRows(tx,sql`SELECT id FROM academic_sessions WHERE id=${session}`);
    if (!record) throw new HttpError(404,"Academic session not found.");
    await tx.execute(sql`INSERT INTO admission_sessions(id,name,academic_session_id,opens_at,closes_at,created_by)
      VALUES (${id},${name},${session},${opens.toISOString()}::timestamptz,${closes.toISOString()}::timestamptz,${user.id})`);
    await log(tx,user,"session-created",id);
  });
  return {id};
}

export async function createAdmissionIntake(user:User,body:Input) {
  const id=randomUUID(),session=admissionId(body,"sessionId"),program=admissionId(body,"programId");
  const batch=admissionId(body,"batchId"),semester=admissionId(body,"semesterId");
  const seats=numeric(body,"seats",1,10000,true);
  const minimumScore=body.minimumScore===undefined?null:numeric(body,"minimumScore",0,100);
  const fee=body.feeMinor===undefined?0:numeric(body,"feeMinor",0,100000000,true);
  const eligibility=body.eligibility===undefined?"":field(body,"eligibility",1800,0);
  if (body.requiredDocuments!==undefined && !Array.isArray(body.requiredDocuments)) throw new HttpError(400,"Provide a list of required documents.");
  const required=[...new Set((Array.isArray(body.requiredDocuments)?body.requiredDocuments:[]).map(admissionKind))];
  await (await database()).transaction(async tx=>{
    const [matching]=await erpRows(tx,sql`SELECT s.id FROM admission_sessions s
      JOIN academic_batches b ON b.id=${batch} AND b.program_id=${program} AND b.session_id=s.academic_session_id
      JOIN semesters t ON t.id=${semester} AND t.session_id=s.academic_session_id
      WHERE s.id=${session} FOR UPDATE OF s`);
    if (!matching) throw new HttpError(400,"The program, batch, and semester must belong to this admissions session.");
    const requiredArray=required.length?sql`ARRAY[${sql.join(required.map(item=>sql`${item}`),sql`, `)}]::text[]`:sql`ARRAY[]::text[]`;
    await tx.execute(sql`INSERT INTO admission_intakes(id,session_id,program_id,batch_id,semester_id,seats,minimum_score,fee_minor,required_documents,eligibility)
      VALUES (${id},${session},${program},${batch},${semester},${seats},${minimumScore},${fee},${requiredArray},${eligibility})`);
    await log(tx,user,"intake-created",id);
  });
  return {id};
}

export async function publishAdmissionSession(user:User,body:Input) {
  const id=admissionId(body,"sessionId"),published=body.published;
  if (typeof published!=="boolean") throw new HttpError(400,"Choose whether to publish the admissions session.");
  await (await database()).transaction(async tx=>{
    const [session]=await erpRows(tx,sql`SELECT id FROM admission_sessions WHERE id=${id} FOR UPDATE`);
    if (!session) throw new HttpError(404,"Admissions session not found.");
    if (published) {
      const [intake]=await erpRows(tx,sql`SELECT id FROM admission_intakes WHERE session_id=${id} LIMIT 1`);
      if (!intake) throw new HttpError(409,"Add a program intake before publishing.");
    }
    await tx.execute(sql`UPDATE admission_sessions SET published=${published} WHERE id=${id}`);
    await log(tx,user,published?"session-published":"session-withdrawn",id);
  });
  return {id,published};
}

type LockedCase={id:string;applicantId:string;intakeId:string;status:string;statement:string;details:Record<string,string>;
  requiredDocuments:string[];programId:string;batchId:string;semesterId:string;sessionId:string;offeredAt:string|null;
  acceptedAt:string|null;paidAt:string|null;feeMinor:string;minimumScore:string|null;open:boolean;offerValid:boolean};

export async function lockAdmissionCase(tx:ErpTransaction,id:string,owner?:string) {
  const scope=owner?sql`AND app.applicant_id=${owner}`:sql``;
  const [record]=await erpRows<LockedCase>(tx,sql`
    SELECT app.id,app.applicant_id AS "applicantId",app.status,app.statement,c.details,c.intake_id AS "intakeId",
      i.required_documents AS "requiredDocuments",i.program_id AS "programId",i.batch_id AS "batchId",i.semester_id AS "semesterId",
      i.session_id AS "sessionId",i.minimum_score::text AS "minimumScore",i.fee_minor::text AS "feeMinor",c.paid_at AS "paidAt",
      c.offered_at AS "offeredAt",c.accepted_at AS "acceptedAt",coalesce(c.offer_expires_at>now(),false) AS "offerValid",
      (i.results_published_at IS NULL AND s.published AND p.published AND s.opens_at<=now() AND s.closes_at>now()) AS open
    FROM applications app JOIN admission_cases c ON c.application_id=app.id JOIN admission_intakes i ON i.id=c.intake_id
    JOIN admission_sessions s ON s.id=i.session_id JOIN content_items p ON p.id=i.program_id WHERE app.id=${id} ${scope}
    FOR UPDATE OF app,c`);
  if (!record) throw new HttpError(404,"Admissions application not found.");
  return record;
}

export function requireAdmissionDraft(record:LockedCase) {
  if (record.status!=="draft") throw new HttpError(409,"Only draft applications can be edited.");
  if (!record.open) throw new HttpError(409,"This admission intake is closed.");
}

async function lockApplicationIntake(tx:ErpTransaction,id:string,owner?:string) {
  const applicant=owner?sql`AND a.applicant_id=${owner}`:sql``;
  const [intake]=await erpRows<{seats:number;resultsPublishedAt:string|null}>(tx,sql`SELECT i.seats,i.results_published_at AS "resultsPublishedAt"
    FROM admission_intakes i JOIN admission_cases c ON c.intake_id=i.id JOIN applications a ON a.id=c.application_id
    WHERE c.application_id=${id} ${applicant} FOR UPDATE OF i`);
  if (!intake) throw new HttpError(404,"Admissions application not found.");
  return intake;
}

export async function startAdmissionApplication(user:User,body:Input) {
  const intakeId=admissionId(body,"intakeId");
  await synchronizePublicationSchedule();
  return (await database()).transaction(async tx=>{
    await tx.execute(sql`SELECT id FROM users WHERE id=${user.id} FOR UPDATE`);
    const [intake]=await erpRows<{slug:string}>(tx,sql`SELECT p.slug FROM admission_intakes i JOIN admission_sessions s ON s.id=i.session_id
       JOIN content_items p ON p.id=i.program_id
       WHERE i.id=${intakeId} AND i.results_published_at IS NULL AND s.published AND p.published AND s.opens_at<=now() AND s.closes_at>now()
       FOR SHARE OF i`);
    if (!intake) throw new HttpError(404,"Open program intake not found.");
    const [existing]=await erpRows<{id:string;status:string;intakeId:string|null}>(tx,sql`SELECT a.id,a.status,c.intake_id AS "intakeId"
      FROM applications a LEFT JOIN admission_cases c ON c.application_id=a.id
      WHERE a.applicant_id=${user.id} AND a.program_slug=${intake.slug} FOR UPDATE OF a`);
    if (existing?.intakeId===intakeId) return {id:existing.id};
    if (existing && (existing.intakeId || existing.status!=="draft")) throw new HttpError(409,"An application already exists for this program.");
    const id=existing?.id??randomUUID();
    if (!existing) await tx.execute(sql`INSERT INTO applications(id,applicant_id,program_slug,statement,status)
      VALUES (${id},${user.id},${intake.slug},'','draft')`);
    await tx.execute(sql`INSERT INTO admission_cases(application_id,intake_id) VALUES (${id},${intakeId})`);
    await log(tx,user,"application-started",id);
    return {id};
  });
}

export async function saveAdmissionApplication(user:User,body:Input) {
  const id=admissionId(body),statement=field(body,"statement",5000,0);
  const phone=field(body,"phone",25,0);
  if (phone && !/^\+?[0-9 ()-]{7,25}$/.test(phone)) throw new HttpError(400,"Enter a valid contact number.");
  const details={phone,guardian:field(body,"guardian",240,0),education:field(body,"education",1200,0),results:field(body,"results",1200,0),
    ...(body.quota!==undefined?{quota:field(body,"quota",200,0)}:{})};
  await (await database()).transaction(async tx=>{
    requireAdmissionDraft(await lockAdmissionCase(tx,id,user.id));
    await tx.execute(sql`UPDATE applications SET statement=${statement},updated_at=now() WHERE id=${id}`);
    await tx.execute(sql`UPDATE admission_cases SET details=${JSON.stringify(details)}::jsonb WHERE application_id=${id}`);
    await log(tx,user,"application-edited",id);
  });
  return {id};
}

export async function submitAdmissionApplication(user:User,body:Input) {
  const id=admissionId(body);
  await synchronizePublicationSchedule();
  await (await database()).transaction(async tx=>{
    await lockApplicationIntake(tx,id,user.id);
    const record=await lockAdmissionCase(tx,id,user.id);
    requireAdmissionDraft(record);
    if (record.statement.trim().length<10 || !record.details.phone || !record.details.education || !record.details.results) {
      throw new HttpError(400,"Enter your contact number, education, results and a statement of at least 10 characters.");
    }
    const docs=await erpRows<{kind:string}>(tx,sql`SELECT kind FROM admission_documents WHERE application_id=${id}`);
    if (record.requiredDocuments.some(kind=>!docs.some(doc=>doc.kind===kind))) throw new HttpError(409,"Upload all required documents before submitting.");
    await tx.execute(sql`UPDATE applications SET status='submitted',updated_at=now() WHERE id=${id}`);
    await log(tx,user,"application-submitted",id);
    await erpNotice(tx,user.id,"Application submitted","Open your applications to follow your admission status.");
    for (const reviewer of await applicationReviewers(tx)) {
      await erpNotice(tx,reviewer.id,"Application ready for review","A formal admission application is ready for review.");
    }
  });
  return {id,status:"submitted"};
}

export async function verifyAdmissionDocument(user:User,body:Input) {
  const id=admissionId(body),kind=admissionKind(body.kind);
  await (await database()).transaction(async tx=>{
    const record=await lockAdmissionCase(tx,id);
    if (record.status!=="submitted") throw new HttpError(409,"Only submitted applications can be verified.");
    const [document]=await erpRows(tx,sql`UPDATE admission_documents SET verified_at=now(),verified_by=${user.id}
      WHERE application_id=${id} AND kind=${kind} RETURNING kind`);
    if (!document) throw new HttpError(404,"Admissions document not found.");
    await log(tx,user,"document-verified",id);
  });
  return {id,kind};
}

export async function scoreAdmissionApplication(user:User,body:Input) {
  const id=admissionId(body),score=numeric(body,"score",0,100);
  await (await database()).transaction(async tx=>{
    const intake=await lockApplicationIntake(tx,id);
    const record=await lockAdmissionCase(tx,id);
    if (record.status!=="submitted") throw new HttpError(409,"Only submitted applications can be scored.");
    if (intake.resultsPublishedAt) throw new HttpError(409,"Published admission scores are final.");
    await tx.execute(sql`UPDATE admission_cases SET score=${score} WHERE application_id=${id}`);
    await log(tx,user,"application-scored",id);
  });
  return {id,score};
}

export async function updateAdmissionWaitlist(user:User,body:Input) {
  const id=admissionId(body),waitlisted=body.waitlisted;
  if (typeof waitlisted!=="boolean") throw new HttpError(400,"Choose whether to add this application to the waiting list.");
  await (await database()).transaction(async tx=>{
    const record=await lockAdmissionCase(tx,id);
    if (record.status!=="submitted") throw new HttpError(409,"Only submitted applications can enter the waiting list.");
    const [result]=await erpRows<{score:string|null}>(tx,sql`SELECT score::text FROM admission_cases WHERE application_id=${id}`);
    if (waitlisted && (result.score===null || (record.minimumScore!==null && Number(result.score)<Number(record.minimumScore)))) {
      throw new HttpError(409,"Record a score that meets the program's minimum before adding this application to the waiting list.");
    }
    await tx.execute(sql`UPDATE admission_cases SET waitlisted_at=${waitlisted?sql`coalesce(waitlisted_at,now())`:sql`NULL`} WHERE application_id=${id}`);
    await log(tx,user,waitlisted?"application-waitlisted":"application-unwaitlisted",id);
  });
  return {id,waitlisted};
}

export async function publishAdmissionResults(user:User,body:Input) {
  const id=admissionId(body,"intakeId");
  await (await database()).transaction(async tx=>{
    const [intake]=await erpRows<{resultsPublishedAt:string|null}>(tx,sql`SELECT results_published_at AS "resultsPublishedAt"
       FROM admission_intakes WHERE id=${id} FOR UPDATE`);
    if (!intake) throw new HttpError(404,"Admission intake not found.");
    if (intake.resultsPublishedAt) return;
    const [unscored]=await erpRows(tx,sql`SELECT a.id FROM applications a JOIN admission_cases c ON c.application_id=a.id
      WHERE c.intake_id=${id} AND a.status='submitted' AND c.score IS NULL LIMIT 1`);
    if (unscored) throw new HttpError(409,"Score all submitted applications in this intake before publishing results.");
    const applicants=await erpRows<{id:string}>(tx,sql`SELECT a.applicant_id AS id FROM admission_cases c JOIN applications a ON a.id=c.application_id
       WHERE c.intake_id=${id} AND a.status<>'draft' AND c.score IS NOT NULL`);
    if (!applicants.length) throw new HttpError(409,"Record application scores before publishing results.");
    await tx.execute(sql`WITH ranking AS (
      SELECT c.application_id,row_number() OVER(ORDER BY c.score DESC,a.created_at,c.application_id)::int AS position
      FROM admission_cases c JOIN applications a ON a.id=c.application_id JOIN admission_intakes i ON i.id=c.intake_id
      WHERE c.intake_id=${id} AND a.status IN ('submitted','approved') AND c.score IS NOT NULL AND c.score>=coalesce(i.minimum_score,0)
    ) UPDATE admission_cases c SET merit_position=ranking.position FROM ranking WHERE c.application_id=ranking.application_id`);
    await tx.execute(sql`UPDATE admission_intakes SET results_published_at=now() WHERE id=${id}`);
    await log(tx,user,"results-published",id);
    for (const applicant of applicants) await erpNotice(tx,applicant.id,"Admissions results available","Open your application to view your result.");
  });
  return {id,published:true};
}

export async function recordAdmissionPayment(user:User,body:Input) {
  const id=admissionId(body),reference=field(body,"reference",100);
  const amount=numeric(body,"amountMinor",1,100000000,true);
  await (await database()).transaction(async tx=>{
    const record=await lockAdmissionCase(tx,id);
    if (record.status!=="submitted" && record.status!=="approved") throw new HttpError(409,"Payment recording is available after submission.");
    if (record.paidAt) throw new HttpError(409,"An admission payment has already been recorded.");
    if (amount!==Number(record.feeMinor)) throw new HttpError(400,"The payment must match the configured admission fee.");
    await tx.execute(sql`INSERT INTO financial_transactions(id,reference,user_id,direction,currency,minor_units,posted_at)
      VALUES (${randomUUID()},${reference},${record.applicantId},'credit','BDT',${amount},now()) ON CONFLICT(reference) DO NOTHING`);
    const [receipt]=await erpRows(tx,sql`SELECT id FROM financial_transactions WHERE reference=${reference} AND user_id=${record.applicantId}
      AND direction='credit' AND currency='BDT' AND minor_units=${amount} AND posted_at IS NOT NULL`);
    if (!receipt) throw new HttpError(409,"The receipt is already associated with a different financial transaction.");
    await tx.execute(sql`UPDATE admission_cases SET payment_reference=${reference},payment_by=${user.id},paid_at=now() WHERE application_id=${id}`);
    await log(tx,user,"payment-recorded",id);
  });
  return {id,recorded:true};
}

export async function offerAdmission(user:User,body:Input) {
  const id=admissionId(body),score=numeric(body,"score",0,100),terms=field(body,"terms",3500),expires=instant(body,"expiresAt");
  if (expires<=new Date()) throw new HttpError(400,"The offer deadline must be in the future.");
  await (await database()).transaction(async tx=>{
    const intake=await lockApplicationIntake(tx,id);
    const record=await lockAdmissionCase(tx,id);
    if (record.status!=="submitted" && !(record.status==="approved" && !record.offerValid && !record.acceptedAt)) {
      throw new HttpError(409,"Only submitted applications and expired offers can receive an offer.");
    }
    if (record.minimumScore!==null && score<Number(record.minimumScore)) throw new HttpError(409,"This application does not meet the configured minimum score.");
    if (intake.resultsPublishedAt) {
      const [result]=await erpRows<{score:string|null}>(tx,sql`SELECT score::text FROM admission_cases WHERE application_id=${id}`);
      if (result.score===null || score!==Number(result.score)) throw new HttpError(409,"Use the published admission score when issuing an offer.");
    }
    const docs=await erpRows<{kind:string}>(tx,sql`SELECT kind FROM admission_documents WHERE application_id=${id} AND verified_at IS NOT NULL`);
    if (record.requiredDocuments.some(kind=>!docs.some(doc=>doc.kind===kind))) throw new HttpError(409,"Verify all required documents before offering admission.");
    const [occupied]=await erpRows<{count:number}>(tx,sql`SELECT count(*)::int AS count FROM admission_cases
       WHERE intake_id=${record.intakeId} AND application_id<>${id} AND (accepted_at IS NOT NULL OR offer_expires_at>now())`);
    if (occupied.count>=intake.seats) throw new HttpError(409,"All seats for this intake are reserved.");
    await tx.execute(sql`UPDATE admission_cases SET score=${score},terms=${terms},offered_at=now(),waitlisted_at=NULL,
      offer_expires_at=${expires.toISOString()}::timestamptz WHERE application_id=${id}`);
    await tx.execute(sql`UPDATE applications SET status='approved',updated_at=now() WHERE id=${id}`);
    await log(tx,user,"offer-issued",id);
    await erpNotice(tx,record.applicantId,"Admissions offer available","Review your admissions offer and deadline in the applicant portal.");
  });
  return {id,status:"approved"};
}

export async function declineAdmission(user:User,body:Input) {
  const id=admissionId(body),reason=field(body,"reason",3500);
  await (await database()).transaction(async tx=>{
    const record=await lockAdmissionCase(tx,id);
    if (record.status!=="submitted") throw new HttpError(409,"Only a submitted application can be declined.");
    await tx.execute(sql`UPDATE applications SET status='declined',updated_at=now() WHERE id=${id}`);
    await tx.execute(sql`UPDATE admission_cases SET terms=${reason},waitlisted_at=NULL WHERE application_id=${id}`);
    await log(tx,user,"application-declined",id);
    await erpNotice(tx,record.applicantId,"Admissions decision available","Review the decision in the applicant portal.");
  });
  return {id,status:"declined"};
}

export async function acceptAdmission(user:User,body:Input) {
  const id=admissionId(body);
  return (await database()).transaction(async tx=>{
    await tx.execute(sql`SELECT id FROM users WHERE id=${user.id} FOR UPDATE`);
    const record=await lockAdmissionCase(tx,id,user.id);
    const [existing]=await erpRows<{studentNumber:string|null;admissionId:string|null;programId:string|null;batchId:string|null}>(tx,sql`
      SELECT student_number AS "studentNumber",admission_application_id AS "admissionId",program_id AS "programId",batch_id AS "batchId"
      FROM students WHERE user_id=${user.id} FOR UPDATE`);
    if (record.acceptedAt && existing?.admissionId===id && existing.studentNumber) return {id,studentNumber:existing.studentNumber};
    if (record.status!=="approved" || !record.offerValid || !record.offeredAt) throw new HttpError(409,"An active admission offer is required.");
    if (Number(record.feeMinor)>0 && !record.paidAt) throw new HttpError(409,"The configured admission payment must be recorded before acceptance.");
    if (existing && (existing.admissionId || (existing.programId && existing.programId!==record.programId) || (existing.batchId && existing.batchId!==record.batchId))) {
      throw new HttpError(409,"An existing student record requires a registrar review before accepting this offer.");
    }
    const studentNumber=existing?.studentNumber??(await erpRows<{number:string}>(tx,sql`SELECT allocate_student_number() AS number`))[0].number;
    await tx.execute(sql`INSERT INTO students(user_id,student_number,status,program_id,batch_id,semester_id,admission_session_id,admission_application_id)
      VALUES (${user.id},${studentNumber},'active',${record.programId},${record.batchId},${record.semesterId},${record.sessionId},${id})
      ON CONFLICT(user_id) DO UPDATE SET student_number=excluded.student_number,status=excluded.status,program_id=excluded.program_id,
        batch_id=excluded.batch_id,semester_id=excluded.semester_id,admission_session_id=excluded.admission_session_id,admission_application_id=excluded.admission_application_id`);
    await establishIdentity(tx,user.id,user.role,new Date());
    await tx.insert(identityUserRoles).values({userId:user.id,roleCode:"student"}).onConflictDoNothing();
    await tx.execute(sql`UPDATE admission_cases SET accepted_at=now() WHERE application_id=${id}`);
    const [profile]=await erpRows<{ready:boolean}>(tx,sql`SELECT EXISTS(SELECT 1 FROM schema_migrations WHERE version=12) AS ready`);
    if (profile.ready) {
      const details=Object.fromEntries(Object.entries({phone:record.details.phone,guardianName:record.details.guardian}).filter(([,value])=>value));
      await tx.execute(sql`INSERT INTO student_profiles(student_id,details) VALUES (${user.id},${JSON.stringify(details)}::jsonb)
        ON CONFLICT(student_id) DO UPDATE SET details=excluded.details || student_profiles.details,updated_at=now()`);
    }
    await log(tx,user,"offer-accepted",id);
    await erpNotice(tx,user.id,"Student enrollment confirmed",`Your student number is ${studentNumber}. Open the student portal to continue.`);
    return {id,studentNumber};
  });
}
