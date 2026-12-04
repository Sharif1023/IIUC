import type { AcademicCourse } from "./phase2-academics";

export const departmentScheduleFields = {
  "class-routine": "classRoutine",
  "examination-routine": "examinationRoutine",
  "academic-calendar": "academicCalendar",
} as const;

type ScheduleTopic = keyof typeof departmentScheduleFields;
export type ScheduleRow = [period:string, slot:string, activity:string];

function isScheduleRow(value: unknown): value is ScheduleRow {
  return Array.isArray(value) && value.length === 3 && value.every((cell: unknown) =>
    typeof cell === "string" && cell.trim().length > 0 && cell.length <= 160 && !cell.includes("\0") && cell.isWellFormed());
}

export function parseDepartmentSchedule(raw: string): ScheduleRow[] | null {
  try {
    const rows: unknown = JSON.parse(raw);
    if (Array.isArray(rows) && rows.length <= 40 && rows.every(isScheduleRow)) return rows;
  } catch { /* The editor reports invalid schedules before publication. */ }
  return null;
}

export function illustrativeDepartmentSchedule(topic: ScheduleTopic, courses: AcademicCourse[]): ScheduleRow[] {
  if (!courses.length) return [];
  if (topic === "academic-calendar") {
    const firstCourseBySemester = new Map<string, AcademicCourse>();
    for (const course of courses) {
      if (!firstCourseBySemester.has(course.term)) firstCourseBySemester.set(course.term,course);
    }
    return Array.from(firstCourseBySemester,([term,course]) =>
      [`Semester ${term}`,"Teaching and assessment",`${course.code} · ${course.title}`]);
  }
  const activity = topic === "class-routine" ? "Teaching example" : "Assessment example";
  return courses.filter(course => course.term === courses[0].term).slice(0,3).map((course,index) =>
    [`Day ${index+1}`,activity,`${course.code} · ${course.title}`]);
}
