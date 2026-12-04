import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import type { User } from "./auth";
import { database } from "./db";
import { admissionId } from "./erp-admissions";
import { erpRows } from "./erp-scope";
import { field,HttpError } from "./http";
import { audit } from "./schema";

export async function admissionWorkspace(user:User,scope:"own"|"review") {
  const db=await database();
  const own=scope==="own";
  const [intakes,applications,sessions,plans,programs,terms,batches]=await Promise.all([
    erpRows(db,sql`SELECT i.id,s.id AS "sessionId",s.name AS session,p.title AS program,p.slug,s.opens_at AS "opensAt",s.closes_at AS "closesAt",
      i.required_documents AS "requiredDocuments",i.eligibility,i.fee_minor::text AS "feeMinor",i.minimum_score::text AS "minimumScore",i.seats,
      i.results_published_at AS "resultsPublishedAt",
      (i.results_published_at IS NULL AND s.published AND p.published AND s.opens_at<=now() AND s.closes_at>now()) AS open
      FROM admission_intakes i JOIN admission_sessions s ON s.id=i.session_id JOIN content_items p ON p.id=i.program_id
      WHERE ${!own} OR (s.published AND p.published AND s.closes_at>now()) ORDER BY s.opens_at DESC,p.title LIMIT 250`),
    erpRows(db,sql`WITH eligible_intakes AS (SELECT DISTINCT c.intake_id FROM admission_cases c JOIN applications app ON app.id=c.application_id
        WHERE ${own?sql`app.applicant_id=${user.id}`:sql`app.status<>'draft'`}),
       merit AS (SELECT c.application_id,row_number() OVER(PARTITION BY c.intake_id ORDER BY c.score DESC,app.created_at,c.application_id)::int AS position
        FROM admission_cases c JOIN eligible_intakes eligible ON eligible.intake_id=c.intake_id JOIN applications app ON app.id=c.application_id
        JOIN admission_intakes i ON i.id=c.intake_id
        WHERE app.status IN ('submitted','approved') AND c.score IS NOT NULL AND c.score>=coalesce(i.minimum_score,0))
      SELECT a.id,a.applicant_name AS "applicantName",a.intake_id AS "intakeId",a.program,p.slug,a.status,a.statement,a.details,
      a.terms,a.offered_at AS "offeredAt",a.offer_expires_at AS "offerExpiresAt",coalesce(a.offer_expires_at>now(),false) AS "offerActive",
      a.accepted_at AS "acceptedAt",a.paid_at AS "paidAt",
      i.fee_minor::text AS "feeMinor",i.required_documents AS "requiredDocuments",student.student_number AS "studentNumber",
      CASE WHEN ${!own} OR i.results_published_at IS NOT NULL THEN a.score::text END AS score,
      CASE WHEN ${!own} OR i.results_published_at IS NOT NULL THEN a.waitlisted_at END AS "waitlistedAt",
      CASE WHEN i.results_published_at IS NOT NULL THEN a.merit_position WHEN ${!own} THEN merit.position END AS "meritPosition",
      i.results_published_at IS NOT NULL AS "resultsPublished",
      test.name AS "testName",test.starts_at AS "testStartsAt",test.location AS "testLocation",test.instructions AS "testInstructions",
      (SELECT COALESCE(jsonb_agg(jsonb_build_object('kind',d.kind,'filename',d.filename,'verified',d.verified_at IS NOT NULL)
        ORDER BY d.kind),'[]'::jsonb) FROM admission_documents d WHERE d.application_id=a.id) AS documents
      FROM (SELECT app.id,u.name AS applicant_name,app.applicant_id,app.status,app.statement,app.updated_at,p.title AS program,c.*
        FROM applications app JOIN users u ON u.id=app.applicant_id JOIN content_items p ON p.slug=app.program_slug
        JOIN admission_cases c ON c.application_id=app.id
        WHERE ${own?sql`app.applicant_id=${user.id}`:sql`app.status<>'draft'`} ORDER BY app.updated_at DESC LIMIT 250) a
      JOIN admission_intakes i ON i.id=a.intake_id JOIN content_items p ON p.id=i.program_id
      LEFT JOIN students student ON student.admission_application_id=a.id LEFT JOIN admission_tests test ON test.intake_id=a.intake_id
      LEFT JOIN merit ON merit.application_id=a.id
      ORDER BY a.updated_at DESC`),
    own?[]:erpRows(db,sql`SELECT id,name,academic_session_id AS "academicSessionId",opens_at AS "opensAt",closes_at AS "closesAt",published
      FROM admission_sessions ORDER BY opens_at DESC LIMIT 100`),
    own?[]:erpRows(db,sql`SELECT id,title FROM academic_sessions ORDER BY starts_on DESC LIMIT 100`),
    own?[]:erpRows(db,sql`SELECT p.id,c.title FROM academic_programs p JOIN content_items c ON c.id=p.id WHERE c.published ORDER BY c.title LIMIT 200`),
    own?[]:erpRows(db,sql`SELECT id,title,session_id AS "academicSessionId" FROM semesters ORDER BY starts_on DESC LIMIT 200`),
    own?[]:erpRows(db,sql`SELECT id,title,session_id AS "academicSessionId",program_id AS "programId" FROM academic_batches ORDER BY title LIMIT 200`),
  ]);
  return {intakes,applications,sessions,plans,programs,terms,batches};
}

export async function scheduleAdmissionTest(user:User,body:Record<string,unknown>) {
  const id=admissionId(body,"intakeId"),name=field(body,"name",120),location=field(body,"location",200),instructions=field(body,"instructions",1800,0);
  const starts=field(body,"startsAt",32);
  if (!starts.includes("T") || !/(?:Z|[+-]\d{2}:\d{2})$/.test(starts) || !Number.isFinite(Date.parse(starts))) throw new HttpError(400,"Choose a valid test date and time.");
  await (await database()).transaction(async tx=>{
    const [intake]=await erpRows(tx,sql`SELECT id FROM admission_intakes WHERE id=${id} FOR UPDATE`);
    if (!intake) throw new HttpError(404,"Admission intake not found.");
    await tx.execute(sql`INSERT INTO admission_tests(intake_id,name,starts_at,location,instructions,created_by)
      VALUES (${id},${name},${new Date(starts).toISOString()}::timestamptz,${location},${instructions},${user.id})
      ON CONFLICT(intake_id) DO UPDATE SET name=excluded.name,starts_at=excluded.starts_at,location=excluded.location,instructions=excluded.instructions`);
    await tx.insert(audit).values({id:randomUUID(),actorId:user.id,resourceId:id,action:"admissions.test-scheduled"});
  });
  return {id};
}

export async function admissionLetter(user:User,id:string,kind:"admit-card"|"offer-letter") {
  const [item]=await erpRows<{name:string;program:string;status:string;offeredAt:string|null;expiresAt:string|null;terms:string|null;
    test:string|null;starts:string|null;location:string|null;instructions:string|null}>(await database(),sql`
    SELECT u.name,p.title AS program,a.status,c.terms,c.offered_at AS "offeredAt",c.offer_expires_at AS "expiresAt",
      t.name AS test,t.starts_at AS starts,t.location,t.instructions
    FROM applications a JOIN users u ON u.id=a.applicant_id JOIN content_items p ON p.slug=a.program_slug
    JOIN admission_cases c ON c.application_id=a.id LEFT JOIN admission_tests t ON t.intake_id=c.intake_id
    WHERE a.id=${id} AND a.applicant_id=${user.id}`);
  if (!item || (kind==="offer-letter" ? !item.offeredAt : !item.test || item.status==="draft" || item.status==="declined")) {
    throw new HttpError(404,"This admissions document is unavailable.");
  }
  const lines=kind==="offer-letter"?["Admissions offer",`Deadline ${new Date(item.expiresAt!).toISOString()}`,item.terms]
    :["Admission test admit card",item.test,`Date and time ${new Date(item.starts!).toISOString()}`,item.location,item.instructions];
  return new Response(["Alderwick University",`Applicant ${item.name}`,`Program ${item.program}`,`Application ${id}`,"",...lines].join("\n"),
    {headers:{"Content-Type":"text/plain; charset=utf-8","Content-Disposition":`attachment; filename="${kind}.txt"`,
      "Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
}
