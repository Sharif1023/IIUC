export const studentErpMigration = {
  version: 12,
  statements: [
    `CREATE TABLE student_profiles (
      student_id uuid PRIMARY KEY REFERENCES students(user_id),
      details jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(details)='object'),
      updated_at timestamptz NOT NULL DEFAULT now()
    )`,
    `CREATE TABLE student_official_records (
      id uuid PRIMARY KEY, student_id uuid NOT NULL REFERENCES students(user_id),
      kind text NOT NULL CHECK (kind IN ('academic','disciplinary','transcript','certificate','status')),
      title text NOT NULL, detail text NOT NULL, occurred_on date NOT NULL DEFAULT current_date,
      certificate_reference text UNIQUE REFERENCES public_certificates(reference),
      created_by uuid NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now()
    )`,
    `CREATE INDEX student_official_records_owner ON student_official_records(student_id,kind,created_at)`,
    `CREATE TABLE student_request_details (
      approval_id uuid PRIMARY KEY REFERENCES administrative_approvals(id),
      subject_id uuid NOT NULL REFERENCES users(id),
      proposal jsonb NOT NULL CHECK (jsonb_typeof(proposal)='object'),
      resolution text NOT NULL DEFAULT ''
    )`,
    `CREATE INDEX student_request_subject ON student_request_details(subject_id)`,
    `ALTER TABLE enrollments ADD COLUMN final_grade_points numeric(3,2) CHECK (final_grade_points BETWEEN 0 AND 4),
      ADD COLUMN grade_released_at timestamptz, ADD COLUMN grade_recorded_by uuid REFERENCES users(id)`,
    `CREATE TABLE teaching_resources (
      id uuid PRIMARY KEY, section_id uuid NOT NULL REFERENCES course_sections(id),
      kind text NOT NULL CHECK (kind IN ('material','assignment')), title text NOT NULL,
      instructions text NOT NULL, resource_url text, due_at timestamptz,
      created_by uuid NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now()
    )`,
    `CREATE INDEX teaching_resources_section ON teaching_resources(section_id,created_at)`,
    `CREATE TABLE assignment_submissions (
      resource_id uuid NOT NULL REFERENCES teaching_resources(id),
      enrollment_id uuid NOT NULL REFERENCES enrollments(id), body text NOT NULL,
      submitted_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(resource_id,enrollment_id)
    )`,
    `CREATE TABLE erp_email_outbox (
      id uuid PRIMARY KEY, recipient_id uuid NOT NULL REFERENCES users(id), title text NOT NULL, body text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(), delivered_at timestamptz,
      attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0), next_attempt_at timestamptz NOT NULL DEFAULT now()
    )`,
    `CREATE INDEX erp_email_pending ON erp_email_outbox(next_attempt_at,created_at) WHERE delivered_at IS NULL`,
    `CREATE INDEX students_program_status ON students(program_id,status)`,
  ],
};
