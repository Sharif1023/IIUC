export const permissionDefinitions = {
  "admin.dashboard.read": "View the administrative dashboard",
  "settings.read": "Read university and website settings",
  "settings.write": "Manage university and website settings",
  "institution.read": "Read institutional records",
  "institution.manage": "Manage institutional and academic records",
  "identity.manage": "Manage institutional user accounts",
  "audit.read": "Read administrative and authentication activity",
  "cms.read": "Read the editorial workspace",
  "cms.write": "Create and edit drafts",
  "cms.review": "Review submitted content",
  "cms.approve": "Approve submitted content",
  "cms.publish": "Schedule, publish and archive content",
  "cms.delete": "Delete permitted content",
  "media.read": "Read the media library",
  "media.manage": "Upload and manage media",
  "admissions.read": "Read submitted admission applications",
  "admissions.review": "Review and decide submitted admission applications",
  "academic.manage": "Manage academic records",
  "academic.faculty": "Manage assigned faculty records",
  "academic.department": "Manage assigned department records",
  "teaching.manage": "Manage assigned teaching records",
  "student.self": "Access own student records",
  "examinations.manage": "Manage examination records",
  "finance.transactions": "Manage assigned financial transactions",
  "finance.manage": "Manage finance administration",
  "hr.manage": "Manage human resources",
  "library.manage": "Manage library operations",
  "iqac.manage": "Manage quality assurance",
  "research.manage": "Manage research records",
  "hostel.manage": "Manage hostel operations",
  "transport.manage": "Manage transport operations",
  "inventory.manage": "Manage inventory",
  "procurement.manage": "Manage procurement",
  "careers.manage": "Manage career administration",
} as const;
export type Permission = keyof typeof permissionDefinitions;
export const allPermissions = Object.keys(permissionDefinitions) as Permission[];

const dashboard = ["admin.dashboard.read", "institution.read"] as const;
const editorial = ["cms.read", "cms.write", "media.read"] as const;
const publishing = ["cms.review", "cms.approve", "cms.publish", "media.manage"] as const;

export const roleDefinitions: { code: string; name: string; permissions: readonly Permission[] }[] = [
  { code: "superadmin", name: "Super Administrator", permissions: allPermissions },
  { code: "website-admin", name: "Website Administrator", permissions: [...dashboard, ...editorial, ...publishing, "cms.delete", "settings.read", "settings.write"] },
  { code: "content-manager", name: "Content Manager", permissions: [...dashboard, ...editorial, ...publishing] },
  { code: "content-editor", name: "Content Editor", permissions: [...editorial, "media.manage"] },
  { code: "registrar", name: "Registrar", permissions: [...dashboard, "institution.manage", "academic.manage", "admissions.read"] },
  { code: "dean", name: "Dean", permissions: ["academic.faculty"] },
  { code: "department-head", name: "Department Head", permissions: ["academic.department"] },
  { code: "admission-officer", name: "Admission Officer", permissions: ["admissions.read", "admissions.review"] },
  { code: "examination-controller", name: "Examination Controller", permissions: ["examinations.manage"] },
  { code: "teacher", name: "Teacher", permissions: ["teaching.manage"] },
  { code: "student", name: "Student", permissions: ["student.self"] },
  { code: "accounts-officer", name: "Accounts Officer", permissions: ["finance.transactions"] },
  { code: "finance-admin", name: "Finance Administrator", permissions: ["finance.transactions", "finance.manage"] },
  { code: "hr-admin", name: "HR Administrator", permissions: ["hr.manage"] },
  { code: "librarian", name: "Librarian", permissions: ["library.manage"] },
  { code: "iqac-admin", name: "IQAC Administrator", permissions: ["iqac.manage"] },
  { code: "research-admin", name: "Research Administrator", permissions: ["research.manage"] },
  { code: "hostel-admin", name: "Hostel Administrator", permissions: ["hostel.manage"] },
  { code: "transport-officer", name: "Transport Officer", permissions: ["transport.manage"] },
  { code: "inventory-officer", name: "Inventory Officer", permissions: ["inventory.manage"] },
  { code: "procurement-officer", name: "Procurement Officer", permissions: ["procurement.manage"] },
  { code: "career-admin", name: "Career Administrator", permissions: ["careers.manage"] },
  { code: "auditor", name: "Read-only Auditor", permissions: [...dashboard, "audit.read", "settings.read"] },
  { code: "applicant", name: "Applicant", permissions: [] },
];

export const legacyIdentityRoles = {
  applicant: "applicant",
  student: "student",
  teacher: "teacher",
  department: "department-head",
  admin: "admission-officer",
  exam: "examination-controller",
  finance: "finance-admin",
  hr: "hr-admin",
  library: "librarian",
  superadmin: "superadmin",
} as const;

export function isPermission(value: string): value is Permission {
  return Object.hasOwn(permissionDefinitions, value);
}

export function isPrivileged(permissions: readonly string[]) {
  return permissions.some(permission => permission.endsWith(".manage") ||
    permission === "settings.write" || permission === "cms.publish" ||
    permission === "cms.approve" || permission === "admissions.review");
}

