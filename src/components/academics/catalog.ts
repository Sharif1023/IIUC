import type { PublicSeedItem } from "@/content/public-seed";
import type { AcademicCourse } from "@/content/phase2-academics";

export const academicDirectories = {
  faculties: { kind: "faculty", title: "Faculties & institutes", bn: "অনুষদ ও ইনস্টিটিউট", description: "Explore the university's academic faculties, departments and teaching initiatives.", image: "/images/campus.webp" },
  departments: { kind: "department", title: "Departments", bn: "বিভাগ", description: "Find a department and explore its programs, courses, research and student activities.", image: "/images/lab.webp" },
  people: { kind: "person", title: "Faculty & staff directory", bn: "শিক্ষক ও কর্মী নির্দেশিকা", description: "Find academic and professional staff by department, teaching or research interest.", image: "/images/community.webp" },
  programs: { kind: "program", title: "Program finder", bn: "প্রোগ্রাম অনুসন্ধান", description: "Compare study levels, departments, awards and teaching formats.", image: "/images/library.webp" },
} as const;

export type AcademicDirectory = keyof typeof academicDirectories;

export const programTracks = {
  undergraduate: ["Undergraduate programs", "স্নাতক প্রোগ্রাম"],
  postgraduate: ["Postgraduate programs", "স্নাতকোত্তর প্রোগ্রাম"],
  masters: ["Master’s programs", "মাস্টার্স প্রোগ্রাম"],
  mba: ["MBA programs", "এমবিএ প্রোগ্রাম"],
  diploma: ["Diploma programs", "ডিপ্লোমা প্রোগ্রাম"],
  certificate: ["Certificate programs", "সার্টিফিকেট প্রোগ্রাম"],
  language: ["Language courses", "ভাষা কোর্স"],
  international: ["International programs", "আন্তর্জাতিক প্রোগ্রাম"],
} as const;

export type ProgramTrack = keyof typeof programTracks;
export function isTrack(value: string): value is ProgramTrack {
  return Object.hasOwn(programTracks, value);
}

export const departmentGroups = [
  { title: "Department", bn: "বিভাগ", topics: [
    ["overview", "Department overview", "বিভাগের পরিচিতি"],
    ["chairmans-message", "Chairman’s message", "বিভাগীয় প্রধানের বার্তা"],
    ["vision-and-mission", "Vision and mission", "দৃষ্টিভঙ্গি ও লক্ষ্য"],
    ["people", "Faculty and staff", "শিক্ষক ও কর্মী"],
    ["contact", "Contact", "যোগাযোগ"],
  ] },
  { title: "Study", bn: "শিক্ষা", topics: [
    ["undergraduate", "Undergraduate programs", "স্নাতক প্রোগ্রাম"],
    ["graduate", "Graduate programs", "স্নাতকোত্তর প্রোগ্রাম"],
    ["program-objectives", "Program objectives", "প্রোগ্রামের উদ্দেশ্য"],
    ["outcomes", "PEO, PLO and CLO", "পিইও, পিএলও ও সিএলও"],
    ["curriculum", "Curriculum", "পাঠ্যক্রম"],
    ["syllabus", "Syllabus", "পাঠ পরিকল্পনা"],
    ["credit-distribution", "Credit distribution", "ক্রেডিট বণ্টন"],
    ["course-list", "Course list", "কোর্স তালিকা"],
    ["semester-wise-courses", "Semester-wise courses", "সেমিস্টারভিত্তিক কোর্স"],
    ["class-routine", "Class routine", "ক্লাস রুটিন"],
    ["examination-routine", "Examination routine", "পরীক্ষার রুটিন"],
    ["academic-calendar", "Academic calendar", "শিক্ষাপঞ্জি"],
    ["academic-regulations", "Academic regulations", "একাডেমিক বিধিমালা"],
  ] },
  { title: "Research and facilities", bn: "গবেষণা ও সুবিধা", topics: [
    ["laboratories", "Laboratories", "গবেষণাগার"],
    ["research-facilities", "Research facilities", "গবেষণা সুবিধা"],
    ["research-groups", "Research groups", "গবেষণা দল"],
    ["research-projects", "Research projects", "গবেষণা প্রকল্প"],
    ["publications", "Publications", "প্রকাশনা"],
  ] },
  { title: "Community and updates", bn: "সম্প্রদায় ও হালনাগাদ", topics: [
    ["student-clubs", "Student clubs", "শিক্ষার্থী ক্লাব"],
    ["student-achievements", "Student achievements", "শিক্ষার্থীদের অর্জন"],
    ["seminars-and-workshops", "Seminars and workshops", "সেমিনার ও কর্মশালা"],
    ["notices", "Notices", "নোটিশ"],
    ["news", "News", "সংবাদ"],
    ["gallery", "Gallery", "গ্যালারি"],
  ] },
] as const;

export const departmentTopics = departmentGroups.flatMap(group => [...group.topics]);

export const academicLinks: Record<string, AcademicDirectory> = {faculty:"faculties", department:"departments", person:"people", program:"programs"};

export function academicHref(item: PublicSeedItem) {
  const directory = academicLinks[item.kind];
  return directory ? "/" + directory + "/" + item.slug : "/explore/" + item.meta.section + "/" + item.slug;
}

export function parseSections(raw?: string) {
  try {
    const result: unknown = JSON.parse(raw || "{}");
    if (result && typeof result === "object" && !Array.isArray(result)) {
      return Object.fromEntries(Object.entries(result).filter(([, value]) => typeof value === "string")) as Record<string, string>;
    }
  } catch { /* Empty values use the template's contextual guidance. */ }
  return {};
}

function isCourse(input: unknown): input is AcademicCourse {
  if (!input || typeof input !== "object") return false;
  const value = input as Partial<AcademicCourse>;
  return typeof value.term === "string" && typeof value.code === "string" &&
    typeof value.title === "string" && typeof value.credits === "number" &&
    Number.isFinite(value.credits) && value.credits >= 0;
}

export function parseCourses(raw?: string) {
  try {
    const list: unknown = JSON.parse(raw || "[]");
    return Array.isArray(list) ? list.filter(isCourse) : [];
  } catch { return []; }
}

export function matchTrack(item: PublicSeedItem, track: ProgramTrack): boolean {
  const meta = item.meta;
  const level = meta.level?.toLowerCase() || "";
  const award = meta.award?.toLowerCase() || "";
  if (track === "postgraduate") return level === "postgraduate" || ["masters", "mba"].includes(meta.track);
  if (track === "masters") return meta.track === track || (level === "postgraduate" && award !== "mba");
  if (track === "mba") return meta.track === track || award === "mba";
  return meta.track === track || level === track || (track === "language" && level.startsWith("language"));
}

export function campusImage(src?: string) {
  return src && /^\/images\/[a-z0-9][a-z0-9.-]+\.(webp|png|jpe?g|avif)$/i.test(src) ? src : undefined;
}

export type AcademicQuery = Record<string, string | string[] | undefined>;
export const readQuery = (query: AcademicQuery, key: string) => typeof query[key] === "string" ? query[key].slice(0, 160).trim() : "";
