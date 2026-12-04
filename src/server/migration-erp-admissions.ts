export const admissionErpMigration = {
  version: 10,
  statements: [
    `CREATE TABLE admission_sessions (
      id uuid PRIMARY KEY, name text NOT NULL, academic_session_id uuid NOT NULL REFERENCES academic_sessions(id),
      opens_at timestamptz NOT NULL, closes_at timestamptz NOT NULL CHECK(closes_at>opens_at),
      published boolean NOT NULL DEFAULT false, created_by uuid NOT NULL REFERENCES users(id)
    )`,
    `CREATE TABLE admission_intakes (
      id uuid PRIMARY KEY, session_id uuid NOT NULL REFERENCES admission_sessions(id),
      program_id uuid NOT NULL REFERENCES academic_programs(id), batch_id uuid NOT NULL REFERENCES academic_batches(id),
      semester_id uuid NOT NULL REFERENCES semesters(id), seats integer NOT NULL CHECK(seats>0),
      minimum_score numeric(5,2) CHECK(minimum_score BETWEEN 0 AND 100),
      fee_minor bigint NOT NULL DEFAULT 0 CHECK(fee_minor>=0),
      required_documents text[] NOT NULL DEFAULT ARRAY[]::text[], eligibility text NOT NULL DEFAULT '', results_published_at timestamptz,
      UNIQUE(session_id,program_id)
    )`,
    `CREATE TABLE admission_cases (
      application_id uuid PRIMARY KEY REFERENCES applications(id), intake_id uuid NOT NULL REFERENCES admission_intakes(id),
      details jsonb NOT NULL DEFAULT '{}'::jsonb CHECK(jsonb_typeof(details)='object'),
      score numeric(5,2) CHECK(score BETWEEN 0 AND 100), merit_position integer CHECK(merit_position>0),
      terms text, offered_at timestamptz, waitlisted_at timestamptz,
      offer_expires_at timestamptz, accepted_at timestamptz,
      payment_reference text UNIQUE REFERENCES financial_transactions(reference), payment_by uuid REFERENCES users(id), paid_at timestamptz,
      CHECK((offered_at IS NULL)=(offer_expires_at IS NULL)),
      CHECK(offer_expires_at IS NULL OR offer_expires_at>offered_at),
      CHECK(accepted_at IS NULL OR offered_at IS NOT NULL),
      CHECK((paid_at IS NULL)=(payment_reference IS NULL) AND (paid_at IS NULL)=(payment_by IS NULL))
    )`,
    `CREATE INDEX admission_cases_intake ON admission_cases(intake_id,application_id)`,
    `CREATE TABLE admission_documents (
      application_id uuid NOT NULL REFERENCES admission_cases(application_id),
      kind text NOT NULL CHECK(kind IN ('photo','certificate','transcript','other')),
      filename text NOT NULL, content_type text NOT NULL CHECK(content_type IN ('application/pdf','image/webp')),
      data bytea NOT NULL CHECK(octet_length(data)>0 AND octet_length(data)<=5242880),
      created_at timestamptz NOT NULL DEFAULT now(), verified_at timestamptz, verified_by uuid REFERENCES users(id),
      CHECK((verified_at IS NULL)=(verified_by IS NULL)), PRIMARY KEY(application_id,kind)
    )`,
    `CREATE TABLE admission_tests (
      intake_id uuid PRIMARY KEY REFERENCES admission_intakes(id), name text NOT NULL, starts_at timestamptz NOT NULL,
      location text NOT NULL, instructions text NOT NULL, created_by uuid NOT NULL REFERENCES users(id)
    )`,
    `ALTER TABLE students ADD COLUMN program_id uuid REFERENCES academic_programs(id),
      ADD COLUMN batch_id uuid REFERENCES academic_batches(id), ADD COLUMN semester_id uuid REFERENCES semesters(id),
      ADD COLUMN admission_session_id uuid REFERENCES admission_sessions(id),
      ADD COLUMN admission_application_id uuid UNIQUE REFERENCES applications(id)`,
    `CREATE SEQUENCE admission_student_numbers AS bigint`,
    `CREATE FUNCTION allocate_student_number() RETURNS text LANGUAGE plpgsql AS $$
      DECLARE student_number_candidate text;
      BEGIN
        LOOP
          student_number_candidate := 'AU-S-' || nextval('admission_student_numbers')::text;
          EXIT WHEN NOT EXISTS(SELECT 1 FROM students WHERE student_number=student_number_candidate);
        END LOOP;
        RETURN student_number_candidate;
      END
    $$`,
  ],
};
