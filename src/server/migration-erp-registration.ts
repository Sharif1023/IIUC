export const registrationErpMigration = {
  version:11,
  statements:[
    `ALTER TABLE semesters ADD COLUMN attendance_threshold numeric(5,2) NOT NULL DEFAULT 75
       CHECK (attendance_threshold BETWEEN 0 AND 100)`,
    `CREATE TABLE registration_requests (
      approval_id uuid PRIMARY KEY REFERENCES administrative_approvals(id),
      student_id uuid NOT NULL REFERENCES students(user_id), section_id uuid NOT NULL REFERENCES course_sections(id),
      kind text NOT NULL CHECK(kind IN ('add','drop','special')), reason text NOT NULL
    )`,
    `CREATE INDEX registration_requests_by_student ON registration_requests(student_id, section_id, kind)`,
    `CREATE TABLE enrollment_changes (
      id uuid PRIMARY KEY, enrollment_id uuid NOT NULL REFERENCES enrollments(id), actor_id uuid NOT NULL REFERENCES users(id),
      action text NOT NULL CHECK(action IN ('register','add','drop','special')), approval_id uuid REFERENCES administrative_approvals(id),
      changed_at timestamptz NOT NULL DEFAULT now()
    )`,
    `CREATE INDEX enrollment_changes_history ON enrollment_changes(enrollment_id,changed_at)`,
    `CREATE TABLE attendance_sessions (
      id uuid PRIMARY KEY, section_id uuid NOT NULL REFERENCES course_sections(id), held_on date NOT NULL,
      session_number smallint NOT NULL CHECK(session_number>0), created_by uuid NOT NULL REFERENCES users(id),
      status text NOT NULL CHECK(status IN ('open','submitted','approved')),
      teacher_presence text CHECK(teacher_presence IN ('present','absent','late','excused')),
      UNIQUE(section_id,held_on,session_number)
    )`,
    `INSERT INTO attendance_sessions(id,section_id,held_on,session_number,created_by,status)
       SELECT gen_random_uuid(),enrollment.section_id,entry.attended_on,1,MIN(entry.recorded_by::text)::uuid,'approved'
       FROM attendance entry JOIN enrollments enrollment ON enrollment.id=entry.enrollment_id
       GROUP BY enrollment.section_id,entry.attended_on`,
    `CREATE TABLE attendance_session_marks (
      enrollment_id uuid NOT NULL REFERENCES enrollments(id), session_id uuid NOT NULL REFERENCES attendance_sessions(id),
      status text NOT NULL CHECK(status IN ('present','absent','late','excused')),
      recorded_by uuid NOT NULL REFERENCES employees(user_id), PRIMARY KEY(enrollment_id,session_id)
    )`,
    `CREATE INDEX attendance_marks_by_session ON attendance_session_marks(session_id)`,
    `CREATE VIEW attendance_entries AS
       SELECT marks.enrollment_id,marks.session_id,session.held_on AS attended_on,marks.status,marks.recorded_by,false AS legacy
       FROM attendance_session_marks marks JOIN attendance_sessions session ON session.id=marks.session_id
       UNION ALL
       SELECT entry.enrollment_id,session.id,entry.attended_on,entry.status,entry.recorded_by,true AS legacy
       FROM attendance entry JOIN enrollments enrollment ON enrollment.id=entry.enrollment_id
       JOIN attendance_sessions session ON session.section_id=enrollment.section_id AND session.held_on=entry.attended_on AND session.session_number=1`,
    `CREATE TABLE attendance_requests (
      approval_id uuid PRIMARY KEY REFERENCES administrative_approvals(id), session_id uuid NOT NULL REFERENCES attendance_sessions(id),
      enrollment_id uuid REFERENCES enrollments(id), proposed_status text CHECK(proposed_status IN ('present','absent','late','excused')),
      reason text NOT NULL, CHECK((enrollment_id IS NULL) = (proposed_status IS NULL))
    )`,
    `CREATE INDEX attendance_requests_by_session ON attendance_requests(session_id,enrollment_id)`,
    `CREATE TABLE attendance_changes (
      id uuid PRIMARY KEY, session_id uuid NOT NULL REFERENCES attendance_sessions(id), enrollment_id uuid REFERENCES enrollments(id),
      actor_id uuid NOT NULL REFERENCES users(id), previous_status text CHECK(previous_status IN ('present','absent','late','excused')),
      next_status text NOT NULL CHECK(next_status IN ('present','absent','late','excused')), approval_id uuid REFERENCES administrative_approvals(id),
      changed_at timestamptz NOT NULL DEFAULT now()
    )`,
    `CREATE INDEX attendance_changes_history ON attendance_changes(session_id,changed_at)`,
    `CREATE TABLE attendance_alerts (
      enrollment_id uuid PRIMARY KEY REFERENCES enrollments(id), active boolean NOT NULL, checked_at timestamptz NOT NULL DEFAULT now()
    )`,
  ],
};
