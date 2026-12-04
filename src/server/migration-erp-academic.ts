export const academicErpMigration = {
  version: 9,
  statements: [
    `CREATE TABLE academic_years (
      id uuid PRIMARY KEY, code text NOT NULL UNIQUE, title text NOT NULL,
      starts_on date NOT NULL, ends_on date NOT NULL CHECK (ends_on >= starts_on)
    )`,
    `CREATE TABLE academic_sessions (
      id uuid PRIMARY KEY, year_id uuid NOT NULL REFERENCES academic_years(id),
      code text NOT NULL, title text NOT NULL, starts_on date NOT NULL, ends_on date NOT NULL CHECK (ends_on >= starts_on),
      UNIQUE(year_id,code)
    )`,
    `CREATE TABLE academic_batches (
      id uuid PRIMARY KEY, program_id uuid NOT NULL REFERENCES academic_programs(id),
      session_id uuid NOT NULL REFERENCES academic_sessions(id), code text NOT NULL, title text NOT NULL,
      UNIQUE(program_id,code)
    )`,
    `ALTER TABLE employees ADD COLUMN faculty_id uuid REFERENCES faculties(id)`,
    `ALTER TABLE semesters ADD COLUMN session_id uuid REFERENCES academic_sessions(id),
      ADD COLUMN term_code text, ADD COLUMN registration_opens_at timestamptz,
      ADD COLUMN registration_closes_at timestamptz,
      ADD COLUMN credit_limit numeric(6,1) NOT NULL DEFAULT 18 CHECK (credit_limit > 0),
      ADD CONSTRAINT valid_registration_window CHECK (
        (registration_opens_at IS NULL AND registration_closes_at IS NULL) OR
        (registration_opens_at IS NOT NULL AND registration_closes_at IS NOT NULL AND registration_closes_at > registration_opens_at)
      )`,
    `CREATE UNIQUE INDEX semesters_session_term ON semesters(session_id,term_code) WHERE session_id IS NOT NULL AND term_code IS NOT NULL`,
    `ALTER TABLE academic_programs ADD COLUMN credit_system text NOT NULL DEFAULT 'credit-hours'
      CHECK (credit_system IN ('credit-hours','ects','institutional'))`,
    `ALTER TABLE courses ADD COLUMN id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(), ADD COLUMN description text NOT NULL DEFAULT '',
      ADD COLUMN learning_outcomes text[] NOT NULL DEFAULT ARRAY[]::text[],
      ADD COLUMN course_type text NOT NULL DEFAULT 'core' CHECK (course_type IN ('core','elective')),
      ADD COLUMN status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive'))`,
    `CREATE TABLE course_prerequisites (
      course_code text NOT NULL REFERENCES courses(code), prerequisite_code text NOT NULL REFERENCES courses(code),
      PRIMARY KEY(course_code,prerequisite_code), CHECK (course_code <> prerequisite_code)
    )`,
    `ALTER TABLE curricula ADD COLUMN status text NOT NULL DEFAULT 'approved' CHECK (status IN ('draft','approved','archived')),
      ADD COLUMN credit_requirement numeric(6,1) CHECK (credit_requirement > 0),
      ADD COLUMN approved_by uuid REFERENCES users(id), ADD COLUMN approved_at timestamptz`,
    `ALTER TABLE curriculum_courses ADD COLUMN course_type text NOT NULL DEFAULT 'core' CHECK (course_type IN ('core','elective'))`,
    `CREATE TABLE classrooms (
      id uuid PRIMARY KEY, campus_id uuid NOT NULL REFERENCES campuses(id), code text NOT NULL, name text NOT NULL,
      capacity integer NOT NULL CHECK (capacity > 0), active boolean NOT NULL DEFAULT true, UNIQUE(campus_id,code)
    )`,
    `ALTER TABLE class_schedules ADD COLUMN classroom_id uuid REFERENCES classrooms(id)`,
    `ALTER TABLE academic_calendar_entries ADD COLUMN kind text NOT NULL DEFAULT 'event'
      CHECK (kind IN ('registration','class','examination','holiday','event','deadline')),
      ADD COLUMN description text NOT NULL DEFAULT ''`,
    `CREATE INDEX schedule_room_weekday ON class_schedules(classroom_id,weekday,starts_at,ends_at)`,
    `CREATE INDEX course_sections_teacher_term ON course_sections(teacher_id,semester_id)`,
    `CREATE INDEX enrollments_student_status ON enrollments(student_id,status)`,
  ],
};
