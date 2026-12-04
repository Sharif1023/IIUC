import { sql, type SQL } from "drizzle-orm";

export function occursInOverlap(weekday:SQL, starts:SQL, ends:SQL) {
  return sql`${starts} + mod((${weekday})::int - extract(isodow FROM ${starts})::int + 7, 7) <= ${ends}`;
}

type Candidate = {id:string|null;sectionId:string;semesterId:string;teacherId:string|null;
  classroomId:string;campusId:string;roomCode:string;weekday:number;startsAt:string;endsAt:string};

export function matchingClassConflict(candidate:Candidate) {
  const {id,sectionId,semesterId,teacherId,classroomId,campusId,roomCode,weekday,startsAt,endsAt}=candidate;
  const matchingRoom=sql`(slot.classroom_id=${classroomId} OR (slot.classroom_id IS NULL AND slot.campus_id=${campusId} AND lower(slot.room)=lower(${roomCode})))`;
  const studentOverlap=sql`EXISTS(SELECT 1 FROM enrollments a JOIN enrollments b ON b.student_id=a.student_id
    WHERE a.section_id=${sectionId} AND b.section_id=other.id AND a.status='enrolled' AND b.status='enrolled')`;
  return sql`
    SELECT CASE WHEN other.id=${sectionId} THEN 'This section already meets during that time.'
      WHEN ${matchingRoom} THEN 'This classroom already has a class during that time.'
      WHEN other.teacher_id=${teacherId}::uuid THEN 'This teacher already has a class during that time.'
      ELSE 'An enrolled student already has a class during that time.' END AS reason
    FROM class_schedules slot JOIN course_sections other ON other.id=slot.section_id
    JOIN semesters other_term ON other_term.id=other.semester_id JOIN semesters selected ON selected.id=${semesterId}
    WHERE slot.id IS DISTINCT FROM ${id}::uuid AND slot.weekday=${weekday} AND slot.starts_at<${endsAt}::time AND slot.ends_at>${startsAt}::time
      AND ${occursInOverlap(sql`slot.weekday`,sql`greatest(selected.starts_on,other_term.starts_on)`,sql`least(selected.ends_on,other_term.ends_on)`)}
      AND (other.id=${sectionId} OR ${matchingRoom} OR other.teacher_id=${teacherId}::uuid OR ${studentOverlap})
    LIMIT 1
  `;
}
