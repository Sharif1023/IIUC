import type { PublicSeedItem } from "./public-seed";
import { archiveCategories, type ArchiveSection } from "./public-archives";

type ExtraMetadata = Record<string, string>;
type RelatedLink = [string, string];
function entry(section: string, kind: string, slug: string, title: string, titleBn: string, description: string, body: string, meta: ExtraMetadata = {}, related: RelatedLink[] = []): PublicSeedItem {
  return {
    slug, kind, title, description, body,
    meta: {
      section, titleBn, ...meta,
      ...(related.length ? { links: JSON.stringify(related.map(([label, href]) => ({ label, href }))) } : {}),
    },
  };
}

type ArchiveSpec = {
  category: string; slug: string; title: string; bn: string; date: string;
  description: string; body: string; meta?: ExtraMetadata; links?: RelatedLink[];
};
function announcement(section: ArchiveSection, spec: ArchiveSpec) {
  const names: Record<string, readonly [string,string]> = archiveCategories[section];
  return entry(section, { news: "news", notices: "notice", events: "event" }[section],
    spec.slug, spec.title, spec.bn, spec.description, spec.body,
    {
      classification: spec.category, category: names[spec.category][0], date: spec.date,
      ...(section === "news" ? { image: "/images/community.webp" } : { attachment: "true" }),
      ...spec.meta,
    }, spec.links);
}

const news: ArchiveSpec[] = [
  { category:"university", slug:"open-university-exhibition", title:"A closer look at the learning exhibition", bn:"শিক্ষা প্রদর্শনীর এক ঝলক", date:"2026-12-02",
    description:"A sample feature on how a campus exhibition can show students’ work in progress.",
    body:"Visitors follow an example brief from the first sketch to a tested prototype. Student teams explain the choices behind their work and share the questions they plan to investigate next. Use the campus tour to see the spaces featured in this demonstration.",
    links:[["Virtual campus tour","/explore/galleries/virtual-campus-tour"]] },
  { category:"faculty", slug:"engineering-studio-review", title:"Engineering students share studio prototypes", bn:"প্রকৌশল শিক্ষার্থীদের স্টুডিও প্রকল্প", date:"2026-11-27",
    description:"An engineering faculty feature on documenting practical design decisions.",
    body:"The example review asks each team to reconstruct its first design, explain the evidence that changed it and write a short handover for the next team.",
    meta:{ image:"/images/lab.webp", facultySlug:"engineering-and-technology" }, links:[["Explore the engineering faculty","/faculties/engineering-and-technology"]] },
  { category:"department", slug:"computing-build-notes", title:"Computing students publish their build notes", bn:"কম্পিউটিং শিক্ষার্থীদের প্রকল্পের নোট", date:"2026-11-23",
    description:"A sample department story about making student computing projects reproducible.",
    body:"Teams write setup instructions, choose representative inputs and record known limitations. Each team then tries another group’s instructions from a clean checkout and sends feedback.",
    meta:{ image:"/images/lab.webp", facultySlug:"engineering-and-technology", department:"computing" }, links:[["Computing department","/departments/computing"]] },
  { category:"research", slug:"field-observation-workshop", title:"From field notes to a shared research question", bn:"মাঠ পর্যবেক্ষণ থেকে গবেষণা প্রশ্ন", date:"2026-11-16",
    description:"A walkthrough of a sample research method using observations of campus spaces.",
    body:"Participants separate measurements, observations and interpretations in a shared worksheet. Comparing notes helps them agree on a question that can be investigated in a follow-up session.",
    meta:{ image:"/images/lab.webp" }, links:[["Research and innovation","/explore/research"]] },
  { category:"student-achievements", slug:"student-team-prototype-showcase", title:"Student team demonstrates an accessible campus guide", bn:"শিক্ষার্থীদের প্রবেশগম্য ক্যাম্পাস নির্দেশিকা", date:"2026-11-12",
    description:"A fictional student achievement featuring a prototype based on visitor feedback.",
    body:"The sample team tested high-contrast maps and plain-language landmark directions with volunteers. The resulting guide combines a short written route with photographs and a step-free alternative.",
    links:[["Community design showcase","/explore/about/community-design-showcase"]] },
  { category:"press-releases", slug:"public-directory-launch", title:"Public university directory opens for thesis demonstration", bn:"থিসিস প্রদর্শনীর জন্য নির্দেশিকা চালু", date:"2026-10-29",
    description:"A sample press release describing the public website’s directories and services.",
    body:"Visitors can browse academic programs and public documents from one directory. The demonstration illustrates publishing workflows and guides visitors to the role-appropriate application or support page.",
    meta:{ attachment:"true" }, links:[["Browse the directory","/explore"]] },
];

const notices: ArchiveSpec[] = [
  { category:"general", slug:"visitor-entrance-notice", title:"Visitor entry and campus wayfinding", bn:"দর্শনার্থীর প্রবেশ ও পথনির্দেশ", date:"2026-11-25", description:"Sample directions for visitors attending a campus activity.", body:"Use the campus map to identify a meeting point and confirm the entry instructions included in your event listing. Prepare to show your event invitation at the reception desk in this demonstration.", links:[["Campus map","/explore/services/campus-location"]] },
  { category:"academic", slug:"studio-review-preparation", title:"Preparing for a studio review", bn:"স্টুডিও পর্যালোচনার প্রস্তুতি", date:"2026-11-22", description:"An academic reminder for sample course project reviews.", body:"Bring a draft, a short summary of what changed and one question for reviewers. Teams can include build notes or a demonstration recording as supporting context.", meta:{ department:"computing",facultySlug:"engineering-and-technology" }, links:[["Academic programs","/programs"]] },
  { category:"admission", slug:"applicant-checklist-notice", title:"Applicant checklist for the sample intake", bn:"নমুনা ভর্তির আবেদন তালিকা", date:"2026-11-19", description:"A checklist for choosing a program and preparing an application statement.", body:"Confirm the program and check its eligibility guidance, keep a copy of your application statement, and use the applicant workspace to view its recorded status.", links:[["Application guide","/explore/admissions/application-guide"],["Apply online","/apply"]] },
  { category:"examination", slug:"exam-routine-reading-guide", title:"Reading the examination routine", bn:"পরীক্ষার সময়সূচি পড়ার নির্দেশিকা", date:"2026-11-15", description:"A sample notice showing which fields to check in an examination schedule.", body:"Match the course code, group, date and venue before planning travel. Contact the examination office through the institutional directory for scheduling questions.", links:[["Administrative offices","/explore/administration"]] },
  { category:"results", slug:"result-access-guidance", title:"Result access and correction enquiries", bn:"ফলাফল ও সংশোধন সংক্রান্ত তথ্য", date:"2026-11-12", description:"Public guidance on private result access and correction requests.", body:"Use your student account to access results when the specialist module is available. Prepare the course code and assessment period for an enquiry. This notice contains no individual results.", links:[["Student workspace","/portal?role=student"]] },
  { category:"administrative", slug:"office-appointment-notice", title:"Preparing for an office appointment", bn:"দপ্তরে সাক্ষাতের প্রস্তুতি", date:"2026-11-10", description:"A sample checklist for choosing an office and preparing an enquiry.", body:"Match your enquiry to the relevant administrative division, summarize what you need and reference the related document or application record if available.", links:[["Office directory","/explore/contact/office-directory"]] },
  { category:"iqac", slug:"quality-feedback-notice", title:"Quality feedback for sample course delivery", bn:"কোর্সের মান নিয়ে মতামত", date:"2026-11-09", description:"Guidance on providing specific and actionable comments for an example review.", body:"Describe the course activity and how it affected your learning. Suggest a concrete change and avoid including personal details about other participants.", links:[["Quality assurance","/explore/iqac"]] },
  { category:"library", slug:"library-quiet-periods", title:"Quiet study areas and group study", bn:"নীরব ও দলগত অধ্যয়নের স্থান", date:"2026-11-06", description:"A sample library announcement about choosing a space for individual or group work.", body:"Select a reading room for independent study and a discussion table for group work. Use the library directory for facility details and the catalogue to plan your reading.", links:[["Central library","/explore/library"]] },
  { category:"jobs", slug:"recruitment-window-notice", title:"Sample recruitment application guidance", bn:"নমুনা নিয়োগ আবেদন নির্দেশিকা", date:"2026-11-05", description:"How to read a sample vacancy and submit a recruitment enquiry.", body:"Review the responsibilities and eligibility in the vacancy, prepare your statement, and use the recruitment form. Use sample identity details when completing this demonstration.", links:[["Vacancies and recruitment","/explore/careers"]] },
  { category:"holiday", slug:"holiday-service-planning", title:"Holiday service availability guidance", bn:"ছুটির দিনে সেবার নির্দেশিকা", date:"2026-10-31", description:"A sample advisory about confirming library, office and transport availability before visiting.", body:"Check service-specific schedules for the day of your visit. If a special schedule is published, compare it with the regular timetable and allow time for a change of route.", links:[["Transport information","/explore/transport"],["Library information","/explore/library"]] },
];

const events: ArchiveSpec[] = [
  { category:"conferences", slug:"applied-learning-conference", title:"Applied learning conference", bn:"ফলিত শিক্ষা সম্মেলন", date:"2027-01-15", description:"A fictional conference exploring project-based learning and assessment.", body:"Sessions move from curriculum design into examples of assessment and student feedback. Use the related research pages for a sample conference call, schedule and submission guidance.", meta:{ time:"09:30–15:30",location:"Research studio",image:"/images/lab.webp" }, links:[["Research and conferences","/explore/research"]] },
  { category:"seminars", slug:"written-argument-seminar", title:"Writing a clear academic argument", bn:"স্পষ্ট একাডেমিক যুক্তি লেখার সেমিনার", date:"2027-01-21", description:"A sample seminar on identifying claims and organizing evidence.", body:"Bring an example paragraph and identify one claim you want the reader to accept. Participants review how sources, examples and limitations shape an argument.", meta:{ time:"14:00–15:30",location:"Library seminar room" }, links:[["Central library","/explore/library"]] },
  { category:"workshops", slug:"research-notebook-workshop", title:"Keeping a useful research notebook", bn:"গবেষণা নোটবুক কর্মশালা", date:"2026-11-08", description:"An archived workshop with a practical sequence for recording observations.", body:"The example workshop starts with a short task, then compares raw notes with a polished summary. Participants save the raw observations, write a reproducible method and identify a follow-up question.", meta:{ time:"10:00–12:00",location:"Research studio" }, links:[["Research directory","/explore/research"]] },
  { category:"cultural", slug:"campus-storytelling-evening", title:"Campus storytelling evening", bn:"ক্যাম্পাস গল্পের সন্ধ্যা", date:"2026-11-04", description:"An archived example of a student-led reading and storytelling event.", body:"Student clubs shared short readings about familiar places. A discussion afterward considered how the same space takes on different meanings for different visitors.", meta:{ time:"16:30–18:00",location:"University courtyard" }, links:[["Campus life","/explore/campus-life"]] },
];

const services = [
  entry("services","service","certificate-verification","Certificate verification","সনদ যাচাই","Check a demonstration certificate reference against the public verification register.",
    "Enter the exact reference printed on a certificate. The public lookup confirms the status and award recorded for that reference. It never displays an owner’s academic record or contact details.",
    { publicView:"certificate", category:"Verification" }, [["Office directory","/explore/contact/office-directory"]]),
  entry("contact","service","contact-us","Contact us","যোগাযোগ","Find the office responsible for your question.",
    "Check the office directory first. A program question belongs with the academic unit, an application status belongs in the applicant workspace, and a library enquiry begins with the central library. The demonstration lists routes to services and approved information.",
    {category:"Contact"}, [["Office directory","/explore/contact/office-directory"],["Admissions support","/explore/contact/admissions-support"],["Campus location and maps","/explore/services/campus-location"]]),
  entry("contact","service","emergency-contacts","Emergency contacts","জরুরি যোগাযোগ","Find the campus safety and medical information channels.",
    "For an immediate emergency, contact the emergency services for your actual location and seek on-site assistance. This demonstration has no staffed emergency dispatch service. Use the campus safety pages to see where approved local contacts and hours would be published.",
    {category:"Safety"}, [["Campus security and safety","/explore/campus-life"],["University administration","/explore/administration"]]),
  entry("contact","service","office-directory","Office directory","দপ্তর নির্দেশিকা","Find academic, administrative and student support offices.",
    "Choose a service to find its responsibilities, contact guidance and related information. Contact channels are managed by their respective office pages.",
    {category:"Contact",publicView:"offices"}),
  entry("services","service","campus-location","Campus location and maps","ক্যাম্পাস অবস্থান ও মানচিত্র","A schematic campus plan with accessible destinations and landmarks.",
    "The illustrated map describes the fictional campus used in this thesis. Choose a landmark to see its role and open the relevant guide. It has no postal address and should not be used for travel.",
    {category:"Visiting",publicView:"map"}, [["Campus photo gallery","/explore/galleries/campus-in-pictures"],["Virtual campus tour","/explore/galleries/virtual-campus-tour"],["Transport information","/explore/transport"]]),
  entry("services","service","newsletter","University newsletter","বিশ্ববিদ্যালয় নিউজলেটার","Sign up for university news and announcements.",
    "Use the form to create or confirm a subscription to the demonstration newsletter. The website keeps a subscription record. Publication and delivery schedules can be supplied when an approved email service is available.",
    {category:"Stay informed",publicView:"newsletter"}, [["University news","/explore/news"],["Privacy policy","/explore/services/privacy-policy"]]),
  entry("services","service","sitemap","Sitemap","সাইটম্যাপ","Browse the complete directory of public routes.",
    "Expand a topic for its published pages or use a dedicated directory for programs, people, news, notices and events.",
    {category:"Website information",publicView:"sitemap"}),
  entry("services","policy","privacy-policy","Privacy policy","গোপনীয়তা নীতি","How this thesis demonstration handles information entered through its forms.",
    "The website stores application statements and contact information entered in admissions and recruitment forms. It stores account and session records for sign-in and email addresses for newsletter subscriptions. The public catalogue contains editorial publications rather than individual application data.\n\nThe language preference is stored in the browser. Access to institutional records depends on the signed-in account and the workflow. Use demonstration details when evaluating the software. Where an institutional deployment replaces this demo, the institution supplies its approved policy, data controller and retention rules.",
    {category:"Website information"}, [["Contact and support","/explore/contact"],["Terms and conditions","/explore/services/terms-and-conditions"]]),
  entry("services","policy","terms-and-conditions","Terms and conditions","ব্যবহারের শর্তাবলি","Terms of use for the public demonstration website.",
    "This demonstration illustrates university workflows, publications and navigation. Programme descriptions, deadlines, images and forms are illustrative. Do not rely on the site to make enrolment, employment or travel decisions. An institutional operator must publish its own approved terms and contact details before real use.",
    {category:"Website information"}, [["Privacy policy","/explore/services/privacy-policy"],["Contact and support","/explore/contact"]]),
  entry("services","policy","accessibility-statement","Accessibility statement","প্রবেশগম্যতা বিবৃতি","Accessibility features and a route to request help.",
    "The demonstration supports keyboard navigation, skip links, visible focus, zoomable text, accessible labels, responsive layouts and captions on the campus film. Some sample documents and untranslated articles may have different language or reading characteristics. If a page is hard to use, include its URL and a description of the issue when reporting it through the university services directory.",
    {category:"Website information"}, [["Contact and support","/explore/contact"],["Campus location and maps","/explore/services/campus-location"]]),
];

export const phase2Public: PublicSeedItem[] = [
  ...news.map(spec => announcement("news", spec)), ...notices.map(spec => announcement("notices", spec)),
  ...events.map(spec => announcement("events", spec)), ...services,
];

