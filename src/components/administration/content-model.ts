export type Status = "draft" | "review" | "approved" | "scheduled" | "published" | "archived";
export type WorkflowAction = "submit" | "approve" | "return" | "publish" | "schedule" | "archive" | "reopen";
export type BlockType = "paragraph" | "heading" | "quote" | "bulleted-list" | "ordered-list";
export type Block = {type: BlockType; text?: string; items?: string[]};
export type Seo = {title?: string; description?: string; canonical?: string};
export type Content = {
  id: string; slug: string; kind: string; title: string; description: string; body: string;
  meta: Record<string,string>; published: boolean; status?: Status; revision?: number;
  richText?: Block[]; seo?: Seo; authorName?: string | null; updatedAt?: string | null;
  deletedAt?: string | null; scheduledAt?: string | null; expiresAt?: string | null;
};
export type Revision = {
  number: number; title: string; description: string; body: string; meta: Record<string,string>;
  richText?: Block[]; seo?: Seo; authorName?: string | null; createdAt: string;
};
export type WorkflowEvent = { id?: string; action?: string; fromStatus?: string; toStatus?: string; note?: string | null; actorName?: string | null; createdAt: string };

export type MediaAsset = {
  id: string; filename: string; type: "image" | "document" | "video"; mimeType?: string;
  size?: number; alt?: string | null; category?: string | null; url?: string | null;
  videoUrl?: string | null; createdAt?: string; updatedAt?: string;
};

export const workflowLabels = {
  submit: "Submit for review", approve: "Approve", return: "Return to draft",
  publish: "Publish", schedule: "Schedule publication", archive: "Archive", reopen: "Reopen draft",
} as const;
export const workflowPermissions: Record<WorkflowAction,string> = {
  submit:"cms.write", approve:"cms.approve", return:"cms.review", publish:"cms.publish",
  schedule:"cms.publish", archive:"cms.publish", reopen:"cms.write",
};
export const transitions: Record<Status, WorkflowAction[]> = {
  draft: ["submit"], review: ["approve", "return"], approved: ["publish", "schedule", "return"],
  scheduled: ["archive", "return"], published: ["archive"], archived: ["reopen"],
};
export const allStatuses: Status[] = ["draft","review","approved","scheduled","published","archived"];
export function stateOf(item: Content): Status { return item.status || (item.published ? "published" : "draft"); }

type Preset = { label: string; kind: string; section: string; meta?: Record<string,string> };
export const presets: Preset[] = [
  {label:"Website page",kind:"article",section:"about"},
  {label:"Homepage editorial",kind:"article",section:"about",meta:{homepage:"true"}},
  {label:"Faculty",kind:"faculty",section:"academics"}, {label:"Department",kind:"department",section:"academics"},
  {label:"Program",kind:"program",section:"academics"}, {label:"Faculty or staff profile",kind:"person",section:"academics"},
  {label:"Leadership profile",kind:"profile",section:"leadership"},
  {label:"Administrative division",kind:"article",section:"administration",meta:{category:"Divisions"}},
  {label:"Admission information",kind:"article",section:"admissions"}, {label:"Fees",kind:"article",section:"admissions",meta:{category:"Fees"}},
  {label:"Scholarships",kind:"article",section:"admissions",meta:{category:"Scholarships"}},
  {label:"News",kind:"news",section:"news"}, {label:"Notice",kind:"notice",section:"notices"}, {label:"Event",kind:"event",section:"events"},
  {label:"Research center",kind:"research",section:"research",meta:{category:"Research Centers"}},
  {label:"Research project",kind:"research",section:"research",meta:{category:"Research projects"}},
  {label:"Publication",kind:"research",section:"research",meta:{category:"Publications"}},
  {label:"Journal",kind:"research",section:"research",meta:{category:"Academic Journals"}},
  {label:"Conference",kind:"research",section:"research",meta:{category:"International Conferences"}},
  {label:"Quality assurance",kind:"article",section:"iqac"}, {label:"Library content",kind:"article",section:"library"},
  {label:"Gallery",kind:"gallery",section:"galleries",meta:{category:"Photo Gallery"}}, {label:"Video",kind:"article",section:"galleries"},
  {label:"Document",kind:"article",section:"services"}, {label:"Career",kind:"vacancy",section:"careers"},
  {label:"Transport",kind:"article",section:"transport"}, {label:"Contact information",kind:"article",section:"contact"},
  {label:"Office directory entry",kind:"office",section:"contact"},
];

type MetadataField = [key: string, label: string, type?: string];
export const commonFields: MetadataField[] = [
  ["titleBn","Bengali title"],["descriptionBn","Bengali summary","textarea"],["bodyBn","Bengali body","textarea"],
  ["category","Category"],["date","Publication or event date","date"],["image","Lead image URL"],["imageAlt","Lead image alt text"],
];
const academicFields: Record<string,MetadataField[]> = {
  faculty: [["department","Department references"],["contact","Contact details"]],
  department: [["facultySlug","Faculty slug"],["contact","Contact details"],
    ["classRoutine","Class routine (JSON rows of period, slot, activity)","textarea"],
    ["examinationRoutine","Examination routine (JSON rows of period, slot, activity)","textarea"],
    ["academicCalendar","Academic calendar (JSON rows of period, slot, activity)","textarea"]],
  program: [["faculty","Faculty"],["department","Department slug"],["level","Academic level"],["award","Award"],["duration","Duration"],["credits","Credits"],["delivery","Delivery"],["coordinator","Coordinator"]],
  person: [["designation","Designation"],["department","Department slug"],["researchInterests","Research interests","textarea"],["teachingInterests","Teaching interests","textarea"],["orcid","ORCID URL"]],
};
export function typeFields(kind: string, section: string): MetadataField[] {
  if (section === "academics") return academicFields[kind] ?? [];
  if (section === "events") return [["location","Location"],["time","Event time"],["classification","Event classification"]];
  if (section === "news" || section === "notices") return [["classification","Classification"],["department","Department slug"],["facultySlug","Faculty slug"]];
  if (section === "careers" && kind === "vacancy") return [["vacancyState","Vacancy state"],["closeDate","Closing date","date"]];
  return [];
}

