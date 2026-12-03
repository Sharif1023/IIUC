export const archiveCategories = {
  news: {
    university: ["University news", "বিশ্ববিদ্যালয় সংবাদ"],
    faculty: ["Faculty news", "অনুষদ সংবাদ"],
    department: ["Department news", "বিভাগীয় সংবাদ"],
    research: ["Research news", "গবেষণা সংবাদ"],
    "student-achievements": ["Student achievements", "শিক্ষার্থীদের অর্জন"],
    "press-releases": ["Press releases", "সংবাদ বিজ্ঞপ্তি"],
  },
  notices: {
    general: ["General notices", "সাধারণ বিজ্ঞপ্তি"],
    academic: ["Academic notices", "একাডেমিক বিজ্ঞপ্তি"],
    admission: ["Admission notices", "ভর্তি বিজ্ঞপ্তি"],
    examination: ["Examination notices", "পরীক্ষা বিজ্ঞপ্তি"],
    results: ["Result notices", "ফলাফল বিজ্ঞপ্তি"],
    administrative: ["Administrative notices", "প্রশাসনিক বিজ্ঞপ্তি"],
    iqac: ["IQAC notices", "আইকিউএসি বিজ্ঞপ্তি"],
    library: ["Library notices", "গ্রন্থাগার বিজ্ঞপ্তি"],
    jobs: ["Job notices", "চাকরির বিজ্ঞপ্তি"],
    holiday: ["Holiday notices", "ছুটির বিজ্ঞপ্তি"],
  },
  events: {
    upcoming: ["Upcoming events", "আসন্ন অনুষ্ঠান"],
    past: ["Past events", "অতীত অনুষ্ঠান"],
    conferences: ["Conferences", "সম্মেলন"],
    seminars: ["Seminars", "সেমিনার"],
    workshops: ["Workshops", "কর্মশালা"],
    cultural: ["Cultural events", "সাংস্কৃতিক অনুষ্ঠান"],
  },
} as const;

export type ArchiveSection = keyof typeof archiveCategories;
export type LocalizedLabel = readonly [string, string];
export const archiveLabel = ["Archive", "আর্কাইভ"] as const;
export function isArchiveSection(section: string): section is ArchiveSection {
  return Object.hasOwn(archiveCategories, section);
}
export function categoriesFor(section: ArchiveSection): Record<string, LocalizedLabel> {
  return { ...archiveCategories[section], archive: archiveLabel };
}

export function campusToday() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Dhaka" }).format(new Date());
}

export function isCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000-")) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const legacyCategories: Record<ArchiveSection, Record<string, string>> = {
  news: { research: "research", "student life": "student-achievements" },
  notices: { academic: "academic", admissions: "admission", "campus life": "library" },
  events: { research: "seminars", "student life": "cultural" },
};
export function classification(section: ArchiveSection, meta: Record<string, string>) {
  const value = (meta.classification || meta.category || "").toLowerCase();
  if (Object.hasOwn(archiveCategories[section], value)) return value;
  if (Object.hasOwn(legacyCategories[section], value)) return legacyCategories[section][value];
  return section === "news" ? "university" : section === "notices" ? "general" : "";
}

export function archiveFilterKey(section: ArchiveSection, value: string) {
  const normalized = value.toLowerCase();
  if (!normalized || Object.hasOwn(categoriesFor(section), normalized)) return normalized;
  const group = Object.entries(categoriesFor(section)).find(([, label]) => label[0].toLowerCase() === normalized);
  if (group) return group[0];
  return Object.hasOwn(legacyCategories[section], normalized) ? legacyCategories[section][normalized] : normalized;
}

