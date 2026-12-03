const syncInstitutionalRecords = `
        INSERT INTO faculties(id,campus_id)
          SELECT id,(SELECT id FROM campuses WHERE code='DEMO') FROM content_items
          WHERE kind='faculty' AND meta->>'section'='academics' ON CONFLICT DO NOTHING;
        INSERT INTO departments(id,faculty_id)
          SELECT entry.id, parent.id FROM content_items entry
          LEFT JOIN content_items owner ON owner.slug=entry.meta->>'facultySlug'
          LEFT JOIN faculties parent ON parent.id=owner.id
          WHERE entry.kind='department' AND entry.meta->>'section'='academics'
          ON CONFLICT(id) DO UPDATE SET faculty_id=excluded.faculty_id WHERE departments.faculty_id IS DISTINCT FROM excluded.faculty_id;
        INSERT INTO administrative_divisions(id) SELECT id FROM content_items WHERE meta->>'section'='administration'
          AND meta->>'category' IN ('Divisions','Offices','Divisions and offices') ON CONFLICT DO NOTHING;
        INSERT INTO leadership(id) SELECT id FROM content_items WHERE meta->>'section'='leadership' AND kind='profile' ON CONFLICT DO NOTHING;
        INSERT INTO staff_profiles(id,department_id)
          SELECT entry.id, department.id FROM content_items entry
          LEFT JOIN content_items owner ON owner.slug=entry.meta->>'department' LEFT JOIN departments department ON department.id=owner.id
          WHERE entry.kind='person' AND coalesce(entry.meta->>'staffGroup',entry.meta->>'category') IN ('Staff','Professional staff')
          ON CONFLICT(id) DO UPDATE SET department_id=excluded.department_id;
        INSERT INTO faculty_profiles(id,department_id)
          SELECT entry.id, department.id FROM content_items entry
          LEFT JOIN content_items owner ON owner.slug=entry.meta->>'department' LEFT JOIN departments department ON department.id=owner.id
          WHERE entry.kind='person' AND coalesce(entry.meta->>'staffGroup',entry.meta->>'category','Faculty') NOT IN ('Staff','Professional staff')
          ON CONFLICT(id) DO UPDATE SET department_id=excluded.department_id;
        INSERT INTO academic_programs(id,department_id,level,award,credits)
          SELECT entry.id, department.id, coalesce(entry.meta->>'level',detail.meta->>'level'),
            coalesce(entry.meta->>'award',detail.meta->>'award'),
            CASE WHEN coalesce(entry.meta->>'credits',detail.meta->>'credits') ~ '^[0-9]{1,4}(\\.[0-9])?$'
              THEN nullif(coalesce(entry.meta->>'credits',detail.meta->>'credits')::numeric,0) ELSE NULL END
          FROM content_items entry
          LEFT JOIN content_items detail ON detail.slug='details-' || entry.slug AND detail.kind='program-details' AND detail.published
          LEFT JOIN content_items owner ON owner.slug=coalesce(entry.meta->>'department',detail.meta->>'department')
          LEFT JOIN departments department ON department.id=owner.id
          WHERE entry.kind='program' AND entry.meta->>'section'='academics'
          ON CONFLICT(id) DO UPDATE SET department_id=excluded.department_id, level=excluded.level, award=excluded.award, credits=excluded.credits;`;

export const institutionMigration = {
  version: 6,
  statements: [
    `CREATE TABLE university_settings (
      id uuid PRIMARY KEY, value jsonb NOT NULL CHECK (jsonb_typeof(value) = 'object'),
      updated_at timestamptz NOT NULL DEFAULT now()
    )`,
    `CREATE TABLE website_settings (
      id uuid PRIMARY KEY REFERENCES university_settings(id), value jsonb NOT NULL CHECK (jsonb_typeof(value) = 'object'),
      updated_at timestamptz NOT NULL DEFAULT now()
    )`,
    `INSERT INTO university_settings (id,value) VALUES ('32d7fddf-4a37-4f44-8c5f-845cfc551ffd','{}')`,
    `INSERT INTO website_settings (id,value) VALUES ('32d7fddf-4a37-4f44-8c5f-845cfc551ffd','{}')`,
    `CREATE TABLE campuses (
      id uuid PRIMARY KEY, code text NOT NULL UNIQUE, name text NOT NULL, address text,
      time_zone text NOT NULL DEFAULT 'Asia/Dhaka'
    )`,
    `INSERT INTO campuses(id,code,name) VALUES ('76eaf0fb-fade-4386-bf42-05125b4f50f4','DEMO','Demonstration campus')`,
    `CREATE TABLE faculties (
      id uuid PRIMARY KEY REFERENCES content_items(id), campus_id uuid REFERENCES campuses(id)
    )`,
    `CREATE TABLE departments (
      id uuid PRIMARY KEY REFERENCES content_items(id), faculty_id uuid REFERENCES faculties(id)
    )`,
    `CREATE INDEX departments_by_faculty ON departments(faculty_id)`,
    `CREATE TABLE administrative_divisions (
      id uuid PRIMARY KEY REFERENCES content_items(id), campus_id uuid REFERENCES campuses(id),
      parent_id uuid REFERENCES administrative_divisions(id), CHECK (parent_id IS DISTINCT FROM id)
    )`,
    `CREATE TABLE employees (
      user_id uuid PRIMARY KEY REFERENCES users(id), employee_number text UNIQUE,
      department_id uuid REFERENCES departments(id), division_id uuid REFERENCES administrative_divisions(id),
      hired_on date, status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','leave','former'))
    )`,
    `CREATE TABLE leadership (
      id uuid PRIMARY KEY REFERENCES content_items(id), employee_id uuid REFERENCES employees(user_id),
      begins_on date, ends_on date CHECK (ends_on >= begins_on)
    )`,
    `CREATE TABLE faculty_profiles (
      id uuid PRIMARY KEY REFERENCES content_items(id), employee_id uuid UNIQUE REFERENCES employees(user_id),
      department_id uuid REFERENCES departments(id)
    )`,
    `CREATE TABLE staff_profiles (
      id uuid PRIMARY KEY REFERENCES content_items(id), employee_id uuid UNIQUE REFERENCES employees(user_id),
      department_id uuid REFERENCES departments(id), division_id uuid REFERENCES administrative_divisions(id)
    )`,
    `CREATE TABLE academic_programs (
      id uuid PRIMARY KEY REFERENCES content_items(id), department_id uuid REFERENCES departments(id),
      level text, award text, credits numeric(6,1) CHECK (credits > 0)
    )`,
    `CREATE INDEX academic_programs_by_department ON academic_programs(department_id)`,
    `CREATE TABLE courses (
      code text PRIMARY KEY, title text NOT NULL, credits numeric(6,1) NOT NULL CHECK (credits >= 0),
      department_id uuid REFERENCES departments(id)
    )`,
    `CREATE TABLE curricula (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), program_id uuid NOT NULL REFERENCES academic_programs(id),
      version integer NOT NULL CHECK (version > 0), title text NOT NULL,
      effective_on date, UNIQUE(program_id,version)
    )`,
    `CREATE TABLE curriculum_courses (
      curriculum_id uuid NOT NULL REFERENCES curricula(id), course_code text NOT NULL REFERENCES courses(code),
      term text NOT NULL, PRIMARY KEY(curriculum_id,course_code)
    )`,
    `CREATE TABLE semesters (
      id uuid PRIMARY KEY, code text NOT NULL UNIQUE, title text NOT NULL,
      starts_on date NOT NULL, ends_on date NOT NULL CHECK (starts_on <= ends_on)
    )`,
    `CREATE TABLE academic_calendar_entries (
      id uuid PRIMARY KEY, semester_id uuid NOT NULL REFERENCES semesters(id),
      title text NOT NULL, starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL CHECK (ends_at >= starts_at),
      publication_id uuid REFERENCES content_items(id)
    )`,
    `CREATE TABLE course_sections (
      id uuid PRIMARY KEY, semester_id uuid NOT NULL REFERENCES semesters(id),
      course_code text NOT NULL REFERENCES courses(code), section_code text NOT NULL,
      teacher_id uuid REFERENCES employees(user_id), capacity integer CHECK (capacity >= 0),
      UNIQUE(semester_id,course_code,section_code)
    )`,
    `CREATE TABLE class_schedules (
      id uuid PRIMARY KEY, section_id uuid NOT NULL REFERENCES course_sections(id), campus_id uuid REFERENCES campuses(id),
      weekday smallint NOT NULL CHECK(weekday BETWEEN 1 AND 7), starts_at time NOT NULL, ends_at time NOT NULL CHECK(ends_at > starts_at),
      room text, UNIQUE(section_id,weekday,starts_at)
    )`,
    `CREATE TABLE students (
      user_id uuid PRIMARY KEY REFERENCES users(id), student_number text UNIQUE,
      status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','leave','completed','withdrawn'))
    )`,
    `CREATE TABLE enrollments (
      id uuid PRIMARY KEY, student_id uuid NOT NULL REFERENCES students(user_id),
      section_id uuid NOT NULL REFERENCES course_sections(id), enrolled_at timestamptz NOT NULL DEFAULT now(),
      status text NOT NULL CHECK(status IN ('enrolled','withdrawn','completed')), UNIQUE(student_id,section_id)
    )`,
    `CREATE TABLE attendance (
      enrollment_id uuid NOT NULL REFERENCES enrollments(id), attended_on date NOT NULL,
      status text NOT NULL CHECK(status IN ('present','absent','late','excused')),
      recorded_by uuid NOT NULL REFERENCES employees(user_id), PRIMARY KEY(enrollment_id,attended_on)
    )`,
    `CREATE TABLE examinations (
      id uuid PRIMARY KEY, section_id uuid NOT NULL REFERENCES course_sections(id),
      name text NOT NULL, starts_at timestamptz, maximum numeric(8,2) NOT NULL CHECK(maximum > 0),
      UNIQUE(section_id,name)
    )`,
    `CREATE TABLE results (
      examination_id uuid NOT NULL REFERENCES examinations(id), enrollment_id uuid NOT NULL REFERENCES enrollments(id),
      mark numeric(8,2) CHECK(mark >= 0), released_at timestamptz, PRIMARY KEY(examination_id,enrollment_id)
    )`,
    `CREATE TABLE financial_transactions (
      id uuid PRIMARY KEY, reference text NOT NULL UNIQUE, user_id uuid REFERENCES users(id),
      direction text NOT NULL CHECK(direction IN ('credit','debit')), currency char(3) NOT NULL,
      minor_units bigint NOT NULL CHECK(minor_units > 0), posted_at timestamptz
    )`,
    `CREATE INDEX financial_transactions_posted ON financial_transactions(currency,posted_at)`,
    `CREATE TABLE fee_rules (
      id uuid PRIMARY KEY, program_id uuid NOT NULL REFERENCES academic_programs(id), semester_id uuid REFERENCES semesters(id),
      code text NOT NULL, minor_units bigint NOT NULL CHECK(minor_units >= 0), currency char(3) NOT NULL,
      UNIQUE NULLS NOT DISTINCT(program_id,semester_id,code)
    )`,
    `CREATE TABLE scholarships (
      id uuid PRIMARY KEY, code text NOT NULL UNIQUE, publication_id uuid UNIQUE REFERENCES content_items(id),
      maximum_minor_units bigint CHECK(maximum_minor_units >= 0), currency char(3)
    )`,
    `CREATE TABLE scholarship_awards (
      student_id uuid NOT NULL REFERENCES students(user_id), scholarship_id uuid NOT NULL REFERENCES scholarships(id),
      semester_id uuid NOT NULL REFERENCES semesters(id), minor_units bigint NOT NULL CHECK(minor_units > 0),
      PRIMARY KEY(student_id,scholarship_id,semester_id)
    )`,
    `CREATE TABLE payroll_records (
      employee_id uuid NOT NULL REFERENCES employees(user_id), period_start date NOT NULL,
      transaction_id uuid UNIQUE REFERENCES financial_transactions(id),
      PRIMARY KEY(employee_id,period_start)
    )`,
    `CREATE TABLE library_copies (
      id uuid PRIMARY KEY, publication_id uuid NOT NULL REFERENCES content_items(id),
      barcode text NOT NULL UNIQUE, location text
    )`,
    `CREATE TABLE library_loans (
      id uuid PRIMARY KEY, copy_id uuid NOT NULL REFERENCES library_copies(id), user_id uuid NOT NULL REFERENCES users(id),
      borrowed_at timestamptz NOT NULL DEFAULT now(), due_at timestamptz NOT NULL, returned_at timestamptz,
      CHECK(due_at >= borrowed_at), CHECK(returned_at IS NULL OR returned_at >= borrowed_at)
    )`,
    `CREATE UNIQUE INDEX library_open_copy ON library_loans(copy_id) WHERE returned_at IS NULL`,
    `CREATE TABLE inventory_assets (
      id uuid PRIMARY KEY, asset_tag text NOT NULL UNIQUE, title text NOT NULL,
      campus_id uuid REFERENCES campuses(id), custodian_id uuid REFERENCES employees(user_id)
    )`,
    `CREATE TABLE hostel_rooms (
      id uuid PRIMARY KEY, campus_id uuid NOT NULL REFERENCES campuses(id), hall text NOT NULL,
      room_number text NOT NULL, capacity integer NOT NULL CHECK(capacity > 0), UNIQUE(campus_id,hall,room_number)
    )`,
    `CREATE TABLE hostel_assignments (
      id uuid PRIMARY KEY, room_id uuid NOT NULL REFERENCES hostel_rooms(id), student_id uuid NOT NULL REFERENCES students(user_id),
      assigned_on date NOT NULL, released_on date CHECK(released_on >= assigned_on)
    )`,
    `CREATE UNIQUE INDEX hostel_active_student ON hostel_assignments(student_id) WHERE released_on IS NULL`,
    `CREATE TABLE transport_services (
      id uuid PRIMARY KEY, code text NOT NULL UNIQUE, campus_id uuid REFERENCES campuses(id),
      publication_id uuid UNIQUE REFERENCES content_items(id), active boolean NOT NULL DEFAULT true
    )`,
    `CREATE TABLE research_participants (
      publication_id uuid NOT NULL REFERENCES content_items(id), user_id uuid NOT NULL REFERENCES users(id),
      responsibility text NOT NULL, PRIMARY KEY(publication_id,user_id)
    )`,
    `CREATE TABLE administrative_approvals (
      id uuid PRIMARY KEY, requested_by uuid NOT NULL REFERENCES users(id), decided_by uuid REFERENCES users(id),
      action text NOT NULL, resource_id uuid NOT NULL, status text NOT NULL CHECK(status IN ('pending','approved','declined')),
      created_at timestamptz NOT NULL DEFAULT now(), decided_at timestamptz,
      CHECK((status='pending') = (decided_by IS NULL AND decided_at IS NULL)),
      CHECK(status='pending' OR (decided_by IS NOT NULL AND decided_at IS NOT NULL))
    )`,
    `CREATE INDEX administrative_approval_queue ON administrative_approvals(status,created_at)`,
    `CREATE TABLE navigation_items (
      id text PRIMARY KEY, parent_id text REFERENCES navigation_items(id) ON DELETE CASCADE,
      location text NOT NULL CHECK(location IN ('main','footer')), label text NOT NULL, label_bn text NOT NULL,
      href text NOT NULL, position integer NOT NULL CHECK(position >= 0),
      CHECK(parent_id IS DISTINCT FROM id)
    )`,
    `CREATE INDEX navigation_location_position ON navigation_items(location,parent_id,position)`,
    `CREATE TABLE homepage_sections (
      key text PRIMARY KEY, visible boolean NOT NULL DEFAULT true, position integer NOT NULL CHECK(position >= 0)
    )`,
    `CREATE VIEW applicant_profiles AS SELECT id AS user_id, created_at FROM users WHERE role='applicant'`,
    `CREATE VIEW admission_records AS SELECT id, applicant_id, program_slug, status, created_at, updated_at FROM applications`,
    `CREATE FUNCTION university_parse_json(raw text) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
       BEGIN RETURN raw::jsonb; EXCEPTION WHEN invalid_text_representation THEN RETURN NULL; END
     $$`,
    `CREATE VIEW published_study_plan AS
      SELECT p.id AS program_id, p.department_id, item->>'code' AS code,
        item->>'title' AS title, (item->>'credits')::numeric(6,1) AS credits, item->>'term' AS term
      FROM academic_programs p JOIN content_items base ON base.id=p.id
      LEFT JOIN content_items detail ON detail.slug='details-' || base.slug AND detail.kind='program-details' AND detail.published
      CROSS JOIN LATERAL (SELECT university_parse_json(coalesce(base.meta->>'courses',detail.meta->>'courses')) AS value) plan
      CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(plan.value)='array' THEN plan.value ELSE '[]'::jsonb END) AS course(item)
      WHERE base.published AND item->>'code' ~ '^[A-Za-z0-9-]{1,32}$'
        AND nullif(item->>'title','') IS NOT NULL AND nullif(item->>'term','') IS NOT NULL
        AND item->>'credits' ~ '^[0-9]{1,4}(\\.[0-9])?$'`,
    `CREATE FUNCTION sync_institutional_catalog() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN${syncInstitutionalRecords}
        INSERT INTO courses(code,title,credits,department_id)
          SELECT DISTINCT ON (code) code,title,credits,department_id FROM published_study_plan
          ORDER BY code,program_id ON CONFLICT(code) DO NOTHING;
        INSERT INTO curricula(program_id,version,title)
          SELECT DISTINCT program_id,1,'Published study plan' FROM published_study_plan
          ON CONFLICT(program_id,version) DO NOTHING;
        INSERT INTO curriculum_courses(curriculum_id,course_code,term)
          SELECT DISTINCT ON (curriculum.id,plan.code) curriculum.id,plan.code,plan.term
          FROM curricula curriculum JOIN published_study_plan plan ON plan.program_id=curriculum.program_id
          WHERE curriculum.version=1 ORDER BY curriculum.id,plan.code,plan.term
          ON CONFLICT(curriculum_id,course_code) DO UPDATE SET term=excluded.term
            WHERE curriculum_courses.term IS DISTINCT FROM excluded.term;
        RETURN NULL;
      END
     $$`,
    `CREATE TRIGGER content_sync_institutional AFTER INSERT OR UPDATE OF kind, meta, published ON content_items
       FOR EACH STATEMENT EXECUTE FUNCTION sync_institutional_catalog()`,
  ],
};

export const homepageCopyMigration = {
  version: 7,
  statements: [
    `ALTER TABLE homepage_sections ADD COLUMN IF NOT EXISTS copy jsonb NOT NULL DEFAULT '{}'
       CHECK(jsonb_typeof(copy)='object')`,
  ],
};

export const curriculumProjectionMigration = {
  version: 8,
  statements: [
    "ALTER TABLE courses ADD COLUMN catalog_managed boolean NOT NULL DEFAULT false",
    "ALTER TABLE curricula ADD COLUMN catalog_managed boolean NOT NULL DEFAULT false",
    "ALTER TABLE curriculum_courses ADD COLUMN catalog_managed boolean NOT NULL DEFAULT false",
    // Migration 6 created this reserved version and title for publication projections.
    `UPDATE curricula SET catalog_managed=true
       WHERE version=1 AND title='Published study plan' AND effective_on IS NULL`,
    // Adopt legacy records that match a current or saved plan. Keep independent rows and manual overrides.
    `WITH recorded_plan AS (
       SELECT program_id, department_id, code, title, credits, term FROM published_study_plan
       UNION ALL
       SELECT curriculum.program_id, program.department_id, item->>'code', item->>'title',
         CASE WHEN item->>'credits' ~ '^[0-9]{1,4}(\\.[0-9])?$' THEN (item->>'credits')::numeric(6,1) END,
         item->>'term'
       FROM curricula curriculum JOIN academic_programs program ON program.id=curriculum.program_id
       JOIN content_items base ON base.id=program.id
       LEFT JOIN content_items detail ON detail.slug='details-' || base.slug AND detail.kind='program-details'
       JOIN cms_revisions revision ON revision.content_id IN (base.id, detail.id)
       CROSS JOIN LATERAL (SELECT university_parse_json(revision.meta->>'courses') AS value) plan
       CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(plan.value)='array' THEN plan.value ELSE '[]'::jsonb END) AS course(item)
       WHERE curriculum.catalog_managed
     ), adopt_memberships AS (
       UPDATE curriculum_courses membership SET catalog_managed=true
       FROM curricula curriculum
       WHERE curriculum.id=membership.curriculum_id AND curriculum.catalog_managed AND EXISTS (
         SELECT 1 FROM recorded_plan plan WHERE plan.program_id=curriculum.program_id
           AND plan.code=membership.course_code AND plan.term=membership.term
       )
     )
     UPDATE courses course SET catalog_managed=true
       WHERE EXISTS (
         SELECT 1 FROM recorded_plan plan WHERE plan.code=course.code AND plan.title=course.title
           AND plan.credits=course.credits AND plan.department_id IS NOT DISTINCT FROM course.department_id
       )`,
    `CREATE OR REPLACE FUNCTION sync_institutional_catalog() RETURNS trigger LANGUAGE plpgsql AS $$
       BEGIN${syncInstitutionalRecords}
         INSERT INTO courses(code,title,credits,department_id,catalog_managed)
           SELECT DISTINCT ON (code) code,title,credits,department_id,true FROM published_study_plan ORDER BY code,program_id
           ON CONFLICT(code) DO UPDATE SET title=excluded.title,credits=excluded.credits,department_id=excluded.department_id
             WHERE courses.catalog_managed AND (courses.title,courses.credits,courses.department_id)
               IS DISTINCT FROM (excluded.title,excluded.credits,excluded.department_id);
         INSERT INTO curricula(program_id,version,title,catalog_managed)
           SELECT DISTINCT program_id,1,'Published study plan',true FROM published_study_plan
           ON CONFLICT(program_id,version) DO NOTHING;
         INSERT INTO curriculum_courses(curriculum_id,course_code,term,catalog_managed)
           SELECT DISTINCT ON (curriculum.id,plan.code) curriculum.id,plan.code,plan.term,true
           FROM curricula curriculum JOIN published_study_plan plan ON plan.program_id=curriculum.program_id
           WHERE curriculum.catalog_managed ORDER BY curriculum.id,plan.code,plan.term
           ON CONFLICT(curriculum_id,course_code) DO UPDATE SET term=excluded.term
             WHERE curriculum_courses.catalog_managed AND curriculum_courses.term IS DISTINCT FROM excluded.term;
         DELETE FROM curriculum_courses membership USING curricula curriculum
           WHERE membership.curriculum_id=curriculum.id AND membership.catalog_managed AND curriculum.catalog_managed
             AND NOT EXISTS (
               SELECT 1 FROM published_study_plan plan
               WHERE plan.program_id=curriculum.program_id AND plan.code=membership.course_code
             );
         RETURN NULL;
       END
     $$`,
    // Run the statement trigger once against an upgraded database without rewriting publication rows.
    "UPDATE content_items SET published=published WHERE false",
  ],
};

