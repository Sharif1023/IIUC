export const roleNames = {
  applicant: "Applicant", student: "Student", teacher: "Teacher", department: "Department & faculty",
  admin: "Administration", exam: "Examinations", finance: "Finance & accounts", hr: "HR & employees",
  library: "Library & operations", superadmin: "Super admin",
} as const;

export type Role = keyof typeof roleNames;
export type View = "login" | "dashboard" | "applications" | "review" | "content" | "profile" | "notifications" | "modules";
export type User = {
  id:string; name:string; email:string; role:Role; permissions?:string[];
  roles:string[]; emailVerified?:boolean; mfaEnabled?:boolean; mfaAvailable?:boolean;
};
export type DemoAccount = Pick<User, "name" | "email" | "role"> & { password: string };
export type Notice = { id: string; title: string; body: string; read: boolean; createdAt: string };
export type ApplicationStatus = "draft" | "submitted" | "approved" | "declined";
export type Application = {
  id: string; applicantId: string; applicantName: string; programSlug: string; programTitle: string;
  statement: string; status: ApplicationStatus; createdAt: string; updatedAt: string;
};
export type Content = {
  id: string; slug: string; kind: string; title: string; description: string;
  body: string; meta: Record<string, string>; published: boolean;
};
export type SearchResult = { id: string; title: string; description: string; href: string; type: string };

export const viewTitles: Record<View, string> = {
  login: "Sign in", dashboard: "Overview", applications: "My applications", review: "Application review",
  content: "Website content", profile: "My profile", notifications: "Notifications", modules: "Module directory",
};
export function isView(value: string): value is View {
  return Object.prototype.hasOwnProperty.call(viewTitles, value);
}
export function isRole(value: string): value is Role {
  return Object.prototype.hasOwnProperty.call(roleNames, value);
}
export function canOpen(view: View, {role,roles,permissions}:User) {
  if (view === "applications") return roles.includes("applicant");
  if (view === "review") return canDecideAdmissions(role,permissions)||Boolean(permissions?.includes("admissions.read"));
  if (view === "content") return role === "superadmin";
  return true;
}
export function canDecideAdmissions(role:Role,permissions?:readonly string[]) {
  return permissions ? permissions.includes("admissions.review") : role==="admin"||role==="superadmin";
}
export const futureModules: Record<Role, string[]> = {
  applicant: ["Admission interviews", "Offer acceptance", "Enrollment handover"],
  student: ["Course registration", "Class timetable", "Attendance and academic records"],
  teacher: ["Teaching assignments", "Class attendance", "Assessment entry"],
  department: ["Curriculum management", "Faculty workload", "Department planning"],
  admin: ["Central records", "Administrative requests", "Institutional reporting"],
  exam: ["Examination scheduling", "Marks processing", "Result publication"],
  finance: ["Student billing", "Accounts receivable", "Budget and ledger"],
  hr: ["Personnel records", "Leave and attendance", "Payroll"],
  library: ["Library catalogue", "Loans and reservations", "Facilities requests"],
  superadmin: ["User provisioning", "Permission administration", "Institutional audit reports"],
};
export function formatDate(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(date) : "—";
}
export function initials(value: string) {
  return value.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}
export function label(value: string) {
  return value.replace(/[-_]/g, " ").replace(/^\w/, (character) => character.toUpperCase());
}
