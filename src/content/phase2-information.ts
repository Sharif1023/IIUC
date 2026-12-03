import type { PublicSeedItem } from "./public-seed";

type Detail = {
  heading: string;
  text?: string;
  items?: string[];
  columns?: string[];
  rows?: string[][];
};

type Resource = { label: string; href: string };
type PageOptions = {
  links?: Resource[];
  downloads?: Resource[];
  sections?: Detail[];
  image?: "campus" | "courtyard" | "library" | "lab" | "community";
  gallery?: "campus";
  media?: { src: string; poster: string; captions: string; title: string; description: string };
};

function page(
  section: string,
  category: string,
  slug: string,
  title: string,
  titleBn: string,
  description: string,
  body: string,
  options: PageOptions = {},
): PublicSeedItem {
  const meta: Record<string, string> = { section, category, titleBn };
  if (options.image) meta.image = "/images/" + options.image + ".webp";
  if (options.gallery) meta.gallery = options.gallery;
  if (options.sections) meta.sections = JSON.stringify(options.sections);
  if (options.links) meta.links = JSON.stringify(options.links);
  if (options.downloads) meta.downloads = JSON.stringify(options.downloads);
  if (options.media) meta.media = JSON.stringify(options.media);
  return { slug, kind: "article", title, description, body, meta };
}

const link = (label: string, href: string): Resource => ({ label, href });
const article = (section: string, slug: string, label: string): Resource => link(label, "/explore/" + section + "/" + slug);
const file = (label: string, name: string): Resource => link(label, "/documents/information/" + name);
const checklist = (heading: string, ...items: string[]): Detail => ({ heading, items });
const detail = (heading: string, text: string): Detail => ({ heading, text });
const table = (heading: string, columns: string[], rows: string[][]): Detail => ({ heading, columns, rows });

const officeDirectory = link("Office directory", "/explore/contact/office-directory");
const emergencyContacts = link("Emergency contact guidance", "/explore/contact/emergency-contacts");
const campusMap = link("Campus location and map", "/explore/services/campus-location");
const campusTour = article("galleries", "virtual-campus-tour", "Virtual campus tour");
const campusGallery = article("galleries", "campus-in-pictures", "Campus photo gallery");
const portal = link("Applicant workspace", "/portal/applications");
const apply = link("Apply online", "/apply");
const programs = link("Program finder", "/programs");
const admission = (slug: string, label: string) => article("admissions", slug, label);
const iqac = (slug: string, label: string) => article("iqac", slug, label);
const admin = (slug: string, label: string) => article("administration", slug, label);
const life = (slug: string, label: string) => article("campus-life", slug, label);
const transport = link("Transport information", "/explore/transport");

function about(slug: string, title: string, bn: string, description: string, body: string, options: PageOptions = {}) {
  return page("about", "Institutional profile", slug, title, bn, description, body, options);
}

function leadership(slug: string, title: string, bn: string, description: string, body: string, options: PageOptions = {}) {
  return page("leadership", "Leadership and governance", slug, title, bn, description, body, options);
}

const universityPages: PublicSeedItem[] = [
  about("history", "University history", "বিশ্ববিদ্যালয়ের ইতিহাস",
    "Trace the development of the university's academic and administrative model.",
    "Alderwick University is a fictional setting for an integrated university website and ERP project. Its history page shows how an institution can publish milestones with source records and review dates.",
    {
      sections: [table("Development stages", ["Stage", "Scope"], [
        ["Institutional concept", "Definition of the academic community, public site and service responsibilities."],
        ["Foundation", "Publication directory, identity services and the initial admissions workflow."],
        ["Public information expansion", "Faculty and department information, research, services and campus resources."],
      ])],
      links: [article("about", "our-university", "University overview"), article("about", "vision-and-mission", "Vision and mission")],
    }),
  about("vision-and-mission", "Vision and mission", "লক্ষ্য ও উদ্দেশ্য",
    "Explore the learning goals and public responsibilities presented in the institutional model.",
    "The demonstration charter connects rigorous inquiry with accessible resources and transparent university services.",
    {
      sections: [
        detail("Vision", "A university community where students can investigate difficult questions, communicate evidence and learn through shared work."),
        detail("Mission", "Provide coherent academic pathways, support student participation, share research responsibly and keep service information clear."),
      ],
      links: [article("about", "university-objectives", "Objectives"), article("about", "core-values", "Core values")],
    }),
  about("university-objectives", "University objectives", "বিশ্ববিদ্যালয়ের উদ্দেশ্য",
    "See how the institutional mission translates into priorities and observable outcomes.",
    "These sample objectives outline what a university could measure through curriculum review, research reporting and student support.",
    {
      sections: [table("Objectives and evidence", ["Objective", "Example evidence"], [
        ["Clear academic pathways", "Published entry requirements, course outcomes and program progression rules."],
        ["Accessible access to services", "Service directories, documented adjustments and usability reviews."],
        ["Credible research practices", "Ethics evidence, supervision records and reviewed publications."],
        ["Responsive administration", "Decision records, published deadlines and accountability checks."],
      ])],
      links: [iqac("quality-improvement-plans", "Quality improvement plans")],
    }),
  about("core-values", "Core values", "মূল মূল্যবোধ",
    "Understand the principles that inform academic and administrative decisions.",
    "Values become visible in how information is verified, how people obtain help and how academic work is credited.",
    {
      sections: [checklist("Principles in practice",
        "Integrity — acknowledge sources, explain decisions and correct errors.",
        "Inclusion — provide accessible routes into information and participation.",
        "Inquiry — let students test ideas and question assumptions.",
        "Public accountability — make policies, responsibilities and limits clear.",
      )],
      links: [article("leadership", "university-governance", "University governance")],
    }),
  about("university-at-a-glance", "University at a glance", "এক নজরে বিশ্ববিদ্যালয়",
    "Find the key academic, governance and campus information in one place.",
    "The public catalogue and homepage show the university's current published offerings. These resources let visitors check the underlying records rather than rely on a static institutional count.",
    {
      sections: [table("Planning a visit or application", ["What to find", "Where to look"], [
        ["Schools and programs", "The university's program finder and faculty landing pages."],
        ["Academic decisions", "Governance pages and published notices."],
        ["Spaces and support", "The campus overview, facilities guide and service directory."],
      ])],
      links: [programs, link("University leadership", "/explore/leadership"), life("campus-overview", "Campus overview"), campusGallery],
    }),
  leadership("board-of-trustees", "Board of Trustees", "ট্রাস্টি বোর্ড",
    "Review the responsibilities, committees and accountability of the governing board.",
    "The illustrative governance model assigns strategic and fiduciary oversight to the board. Verified membership and appointment terms would be published when supplied by an institution.",
    {
      sections: [checklist("Board responsibilities",
        "Approve institutional strategy and track progress against agreed goals.",
        "Review the financial plan, material risks and major operational commitments.",
        "Delegate academic and operational decisions through documented roles and committees.",
      )],
      links: [article("leadership", "chairmans-message", "Chairman's message"), article("leadership", "university-governance", "Governance")],
    }),
  leadership("chairmans-message", "Chairman's message", "চেয়ারম্যানের বার্তা",
    "Read an illustrative board welcome on shared responsibility and accessible education.",
    "Our responsibility is to give students a clear path into university life and the support to use it. A university earns confidence by explaining decisions and showing how its work improves learning.",
    {
      sections: [detail("A note to the university community", "Students, teachers and staff all help make the institution work. Participation in course review and public discussion helps the board understand where resources and attention are needed.")],
      links: [article("leadership", "board-of-trustees", "Board of Trustees")],
    }),
  leadership("vice-chancellor", "Vice-Chancellor", "উপাচার্য",
    "Explore the role of the university's chief academic and executive officer.",
    "This profile describes the office and its public responsibilities. The demonstration has no named officeholder or biographical claims.",
    {
      sections: [checklist("Responsibilities", "Set academic direction with faculty leadership.", "Coordinate university-wide planning and resource decisions.", "Report institutional priorities and outcomes to the governing board.")],
      links: [article("leadership", "vice-chancellors-message", "Vice-Chancellor's message"), article("leadership", "pro-vice-chancellor", "Pro-Vice-Chancellor")],
    }),
  leadership("pro-vice-chancellor", "Pro-Vice-Chancellor", "উপ-উপাচার্য",
    "Understand the executive role that coordinates delegated academic work.",
    "The demonstration mandate groups delegated responsibilities for academic development, cross-faculty coordination and policy implementation. Formal delegations belong in institutional governance records.",
    {
      sections: [checklist("Illustrative portfolio", "Coordinate revised programs and curricula with deans.", "Review how academic policies work across departments.", "Follow through on cross-faculty teaching and research initiatives.")],
      links: [article("leadership", "vice-chancellor", "Vice-Chancellor"), admin("academic-affairs-division", "Academic Affairs Division")],
    }),
  leadership("treasurer", "Treasurer", "কোষাধ্যক্ষ",
    "Find the role responsible for financial stewardship and reporting.",
    "The Treasurer's office provides oversight of budgeting, financial controls and reporting. Questions about individual accounts use the finance division's service route.",
    {
      sections: [checklist("Financial oversight", "Review the annual planning cycle and major commitments.", "Ensure appropriate review of reconciliations and audit findings.", "Report financial performance and significant risks to governance bodies.")],
      links: [admin("accounts-and-finance-division", "Accounts and Finance Division")],
    }),
  leadership("registrar", "Registrar", "রেজিস্ট্রার",
    "Learn how the Registrar oversees university records and official processes.",
    "The Registrar has institutional responsibility for student records, approved university communications and the coordination of governance documentation.",
    {
      sections: [checklist("Role and remit", "Maintain the formal record of academic standing and awards.", "Coordinate authorized academic calendar and regulation publications.", "Protect information used to issue transcripts and certification.")],
      links: [admin("registrars-office", "Registrar's Office"), link("Certificate verification", "/explore/services/certificate-verification")],
    }),
  leadership("former-vice-chancellors", "Former Vice-Chancellors", "সাবেক উপাচার্যবৃন্দ",
    "Find how former officeholders are recorded in the institutional archive.",
    "The demonstration archive has no verified prior appointments. Historic entries would identify the term of office, appointment source and an approved biographical record.",
    {
      sections: [table("Archive record design", ["Field", "Evidence"], [
        ["Officeholder", "Name as recorded in the appointment notice."],
        ["Period", "Confirmed start and end dates with acting appointments identified."],
        ["Source", "Approved record or archived institutional notice."],
      ])],
      links: [article("about", "history", "University history"), article("leadership", "vice-chancellor", "Current office remit")],
    }),
  leadership("organizational-structure", "Organizational structure", "সাংগঠনিক কাঠামো",
    "See the relationship between governance, academic units and university services.",
    "The example operating model defines distinct lines of oversight for policy, education and operations.",
    {
      sections: [table("Reporting model", ["Area", "Responsibility", "Reporting relationship"], [
        ["Board of Trustees", "Strategic and financial oversight", "Institutional governance"],
        ["Vice-Chancellor", "University leadership", "Board of Trustees"],
        ["Deans and department heads", "Faculty and program delivery", "Academic leadership"],
        ["Registrar and administrative divisions", "Records and operational services", "Executive leadership"],
      ])],
      downloads: [file("Download organizational structure chart (CSV)", "organizational-structure.csv")],
      links: [admin("administrative-structure", "Administrative structure")],
    }),
  about("university-rankings", "University rankings", "বিশ্ববিদ্যালয় র‌্যাঙ্কিং",
    "Understand which source, edition and subject scope a rankings entry would disclose.",
    "The demonstration university does not publish an externally verified ranking. Future entries should identify their publisher and edition so visitors can verify each claim.",
    {
      sections: [checklist("Read a ranking entry", "Check the publisher and edition year.", "Identify whether it measures a subject, a country or institutions globally.", "Consult the publisher's methodology and published position.")],
      links: [article("about", "institutional-recognition", "Institutional recognition"), article("about", "institutional-accreditation", "Accreditation")],
    }),
  about("institutional-accreditation", "Institutional accreditation", "প্রাতিষ্ঠানিক অ্যাক্রেডিটেশন",
    "Find the distinction between institutional review and approval of an individual program.",
    "No accreditation is claimed for the fictional university. The institutional record would identify the reviewing authority, decision date, scope and supporting evidence.",
    {
      sections: [checklist("What the public record should show", "The name and published decision of the accrediting body.", "The institutional scope and any conditions.", "The date of the decision and review cycle.")],
      links: [iqac("program-accreditation", "Program accreditation"), iqac("iqac-accreditation", "Accreditation process")],
    }),
  about("institutional-recognition", "Institutional recognition", "প্রাতিষ্ঠানিক স্বীকৃতি",
    "Find the evidence required to publish institutional approvals and recognition.",
    "Recognition records are presented with their issuing body, scope and dated source. The fictional university has no recognition claims to verify.",
    {
      sections: [table("Recognition fields", ["Field", "How to interpret it"], [
        ["Issuing body", "The organization responsible for the approval or recognition."],
        ["Scope", "The institution, qualifications or activities covered by the record."],
        ["Public source", "The authorized reference and document date."],
      ])],
      links: [article("about", "institutional-accreditation", "Accreditation"), article("about", "university-rankings", "University rankings")],
    }),
  page("international", "Agreements", "mous-and-partner-universities", "MoUs and partner universities", "সমঝোতা ও অংশীদার বিশ্ববিদ্যালয়",
    "Explore the formats used to document exchanges and research agreements.",
    "Alderwick's demonstration publishes a partnership workflow without assigning agreements to real universities. Partner entries can be added when agreement scope, dates and contacts are verified.",
    {
      sections: [table("Partnership opportunities", ["Type", "Planning considerations"], [
        ["Shared teaching", "Map curricula, student capacity, intended learning outcomes and support arrangements."],
        ["Research collaboration", "Identify academic leads, funding responsibilities and research ethics processes."],
        ["Mobility", "Set admission conditions, credit transfer rules and participant support."],
      ])],
      links: [article("international", "collaborative-learning", "International collaboration"), admin("international-affairs-and-student-welfare", "International Affairs and Student Welfare")],
    }),
];

type Division = [
  slug: string, title: string, titleBn: string, description: string,
  remit: string, services: string[], intake: string, next: Resource,
];

const divisions: Division[] = [
  ["academic-affairs-division", "Academic Affairs Division", "একাডেমিক বিষয়ক বিভাগ",
    "Find curriculum, progression and academic calendar responsibilities.",
    "Academic Affairs coordinates proposals and decisions that apply across multiple academic units.",
    ["Publish approved academic calendars and changes.", "Route curriculum proposals from academic units for review.", "Maintain guidance on progression and academic regulations."],
    "For a curriculum enquiry, identify the program, catalog version and course code before making contact.",
    programs],
  ["accounts-and-finance-division", "Accounts and Finance Division", "হিসাব ও অর্থ বিভাগ",
    "Find the service responsible for university budgets, accounts and fee enquiries.",
    "The division manages operational finance and distinguishes general fee information from private account records.",
    ["Review fee and billing enquiries.", "Reconcile approved payments and adjustments.", "Prepare finance reports for institutional governance."],
    "Include the program and term for a general fee query. Use authorized channels when sharing information about a specific account.",
    admission("fee-structure", "Admissions fee structure")],
  ["library-and-information-division", "Library and Information Division", "গ্রন্থাগার ও তথ্য বিভাগ",
    "Find responsibility for library collections, digital access and research support.",
    "The division supports information discovery and the responsible use of library resources.",
    ["Catalogue physical and electronic materials.", "Help readers use databases and the institutional repository.", "Coordinate study-space and accessibility enquiries."],
    "Bring the title or catalogue reference and specify whether you need a physical copy, electronic access or citation help.",
    link("Central Library", "/explore/library")],
  ["international-affairs-and-student-welfare", "International Affairs and Student Welfare", "আন্তর্জাতিক বিষয়ক ও শিক্ষার্থী কল্যাণ",
    "Find support for academic mobility, arrival planning and student welfare referrals.",
    "The division coordinates the institutional responsibilities involved in mobility and student welfare.",
    ["Review mobility and exchange proposals.", "Direct students to orientation and support services.", "Coordinate academic credit discussions with departments."],
    "Explain your intended term, academic unit and the kind of support you need. Share travel or identity documents only through approved channels.",
    life("international-student-support", "International student support")],
  ["student-affairs-division", "Student Affairs Division", "শিক্ষার্থী বিষয়ক বিভাগ",
    "Find student participation, society and support responsibilities.",
    "Student Affairs works with student groups and support services so students can participate beyond the classroom.",
    ["Guide students to counselling and accessibility services.", "Coordinate student club recognition and activities.", "Guide event proposals and student representation."],
    "For a club or event enquiry, prepare the activity purpose, expected audience and preferred date.",
    life("student-affairs", "Student affairs and support")],
  ["logistics-and-maintenance", "Logistics and Maintenance", "লজিস্টিকস ও রক্ষণাবেক্ষণ",
    "Find the office responsible for room readiness, repairs and practical event logistics.",
    "The unit monitors shared spaces, arranges repairs and coordinates the movement of equipment for university activities.",
    ["Review maintenance reports and prioritize hazards.", "Confirm room arrangements for approved events.", "Coordinate equipment access and safe storage."],
    "Report the location, description of the issue and whether it creates an immediate hazard.",
    life("campus-facilities", "Campus facilities")],
  ["it-division", "IT Division", "তথ্যপ্রযুক্তি বিভাগ",
    "Get oriented to account access, campus technology and service support.",
    "The IT Division maintains access to university systems and coordinates routine technical support.",
    ["Assist with portal access and account issues.", "Coordinate connectivity and shared classroom technology.", "Review reported service interruptions and security concerns."],
    "Record the page or service, time, device and error message. Keep passwords and authentication codes private.",
    article("contact", "portal-access", "Portal access help")],
  ["planning-and-development", "Planning and Development", "পরিকল্পনা ও উন্নয়ন",
    "Find how institutional development proposals are scoped and monitored.",
    "The unit connects facilities, academic and digital development plans with the institution's priorities.",
    ["Collect evidence and feasibility information.", "Review scope, timing and resource dependencies.", "Track milestones and communicate approved changes."],
    "Describe the need, impacted users, dependencies and expected outcome when preparing an enquiry.",
    iqac("quality-improvement-plans", "Quality improvement plans")],
  ["purchase-and-procurement", "Purchase and Procurement", "ক্রয় ও সংগ্রহ",
    "Learn where to route purchasing, supplier and specification enquiries.",
    "The unit prepares procurement requirements, coordinates requests and maintains documentation for authorized purchases.",
    ["Capture specifications and required delivery dates.", "Coordinate approval and supplier evaluation records.", "Record receiving and handover information."],
    "Prepare an approved requirement and a specification. This demo does not collect tenders or supplier financial details.",
    admin("administrative-office-contacts", "Administrative office contacts")],
  ["transport-management", "Transport Management", "পরিবহন ব্যবস্থাপনা",
    "Find route planning, schedule changes and rider information.",
    "Transport Management coordinates campus travel information and reviews changes caused by academic or operational requirements.",
    ["Publish route and boarding-point information.", "Coordinate schedule changes around campus events and assessments.", "Collect route feedback and accessibility requests."],
    "Identify the route, stop, date and time of the enquiry.",
    transport],
  ["security-affairs", "Security Affairs", "নিরাপত্তা বিষয়ক বিভাগ",
    "Find roles related to campus access, incident reporting and visitor safety.",
    "Security Affairs coordinates access arrangements and the escalation of safety issues within the campus operating model.",
    ["Guide visitor access and event coordination.", "Document safety reports and follow-up requirements.", "Coordinate with facilities teams on physical hazards."],
    "For an actual emergency, contact the appropriate local emergency service. This demonstration does not dispatch responders.",
    emergencyContacts],
  ["law-and-estate-management", "Law and Estate Management", "আইন ও এস্টেট ব্যবস্থাপনা",
    "Learn where to route estate, space-use and agreement questions.",
    "The unit maintains documented institutional responsibilities for property, formal agreements and approved use of university spaces.",
    ["Keep estate and space-use records current.", "Coordinate review of formal agreements.", "Route property-related questions to authorized decision makers."],
    "Identify the site or agreement, relevant dates and the question requiring review. Share private documents only through authorized channels.",
    campusMap],
  ["student-hall-administration", "Student Hall Administration", "ছাত্রাবাস প্রশাসন",
    "Find residence administration, check-in guidance and hall support.",
    "Hall Administration manages the public information used to plan arrival and understand residence responsibilities.",
    ["Publish approved accommodation guidance.", "Coordinate check-in, room handover and maintenance questions.", "Direct residents to welfare and accessibility support."],
    "Include the expected arrival period and any specific access arrangement you want to discuss.",
    life("residential-halls", "Residential halls")],
  ["human-resources-office", "Human Resources", "মানবসম্পদ বিভাগ",
    "Find recruitment information and understand the scope of employee support.",
    "Human Resources coordinates recruitment documentation and the guidance employees use to access workplace services.",
    ["Publish approved recruitment notices and requirements.", "Maintain employee records using authorized systems.", "Direct staff to role and workplace support resources."],
    "Refer to a published vacancy reference when making a recruitment enquiry.",
    link("Careers and recruitment", "/explore/careers")],
  ["examination-controllers-office", "Examination Controller's Office", "পরীক্ষা নিয়ন্ত্রকের দপ্তর",
    "Find responsibilities for examination routines, result notices and formal records.",
    "The office coordinates examination schedules and the release of results through authorized channels.",
    ["Publish approved timetable changes and venue instructions.", "Coordinate examination logistics with academic departments.", "Protect private result records and share public notices separately."],
    "Bring the examination period, program and course code for a scheduling question. Keep personal credentials private.",
    link("Examination notices", "/explore/notices/category/examination")],
  ["registrars-office", "Registrar's Office", "রেজিস্ট্রারের দপ্তর",
    "Understand academic record, status and certification requests.",
    "The Registrar's Office manages institutional records and guides requests that need documented academic standing.",
    ["Route transcript and certification requests.", "Orient visitors to academic regulations and published calendars.", "Coordinate release of records through authorized procedures."],
    "Clarify the type of document, intended recipient and required date before using a private records channel.",
    link("Certificate verification", "/explore/services/certificate-verification")],
  ["public-relations-office", "Public Relations Office", "জনসংযোগ দপ্তর",
    "Find the service responsible for university communications and media enquiries.",
    "Public Relations coordinates the publication of authorized university information and responds to communication requests.",
    ["Review public announcements and press material.", "Coordinate media requests and approved campus assets.", "Direct visitors to public records and event information."],
    "Include your subject, publication or event and the relevant deadline in an enquiry.",
    link("University news", "/explore/news")],
];

const administrationPages = [
  page("administration", "Administration", "university-administration", "University administration", "বিশ্ববিদ্যালয় প্রশাসন",
    "Find the university offices and services responsible for academic and operational work.",
    "University Administration makes the path from a public question to the appropriate service visible. Identify the kind of request before choosing a division.",
    {
      sections: [table("Start with the purpose of your enquiry", ["Purpose", "Responsible area"], [
        ["Progression, calendar or curriculum", "Academic Affairs"],
        ["Billing or fee guidance", "Accounts and Finance"],
        ["Student participation or support", "Student Affairs and Welfare"],
        ["University record or official correspondence", "Registrar's Office"],
      ])],
      links: [admin("university-divisions", "University divisions"), admin("administrative-structure", "Administrative structure"), admin("administrative-office-contacts", "Office contacts")],
    }),
  page("administration", "Administration", "administrative-structure", "Administrative structure", "প্রশাসনিক কাঠামো",
    "See which units provide records, academic operations and campus services.",
    "The demonstration groups services by responsibility and shows where an unresolved enquiry can be referred.",
    {
      sections: [table("Operating responsibilities", ["Cluster", "Example services", "Coordination"], [
        ["Academic operations", "Academic Affairs, Registrar and Examinations", "Academic leadership and governance"],
        ["Corporate services", "Finance, HR, IT and Procurement", "Executive administration"],
        ["Campus services", "Maintenance, transport, halls and security", "Operations leadership"],
        ["Student and external affairs", "Student Welfare, International Affairs and Public Relations", "Service leadership"],
      ])],
      links: [article("leadership", "organizational-structure", "University organizational structure"), admin("university-divisions", "University divisions")],
    }),
  page("administration", "Administration", "university-divisions", "University divisions", "বিশ্ববিদ্যালয়ের বিভাগসমূহ",
    "Browse the remit and enquiry guidance for each administrative division.",
    "Each administrative division has a service page that defines its remit and the information to prepare before seeking help.",
    { links: divisions.map(([slug, title]) => admin(slug, title)) }),
  ...divisions.map(([slug, title, titleBn, description, remit, services, intake, next]) =>
    page("administration", "Divisions and offices", slug, title, titleBn, description, remit, {
      sections: [checklist("Service responsibilities", ...services), detail("Before contacting the office", intake)],
      links: [next, admin("administrative-office-contacts", "Administrative office contacts")],
    })),
  page("administration", "Contacts", "administrative-staff-directory", "Administrative staff directory", "প্রশাসনিক কর্মী নির্দেশিকা",
    "Locate administrative points of responsibility by service area.",
    "The directory routes visitors to an office by function. Named staff and personal contact details require verified institutional records.",
    {
      sections: [table("Administrative responsibilities", ["Role or team", "Use this route for"], [
        ["Registrar's Office", "Academic records and certification enquiries."],
        ["Examination Controller", "Examination schedules and authorized result information."],
        ["Service support staff", "Operational or technology enquiries."],
        ["Public Relations Office", "Media and verified communication requests."],
      ])],
      links: [link("Search people", "/people"), admin("university-divisions", "Browse administrative divisions"), officeDirectory],
    }),
  page("administration", "Contacts", "administrative-office-contacts", "Administrative office contacts", "প্রশাসনিক দপ্তরের যোগাযোগ",
    "Route an administrative question without sharing private information publicly.",
    "Use the service pages to identify the relevant office and the information to prepare. Verified live contacts can be added to the appropriate desk records.",
    {
      sections: [checklist("Prepare your enquiry",
        "Identify the office, requested outcome and the date or academic term.",
        "Use an approved private channel for names, account identifiers, documents and decisions.",
        "Include a previous correspondence reference if the same service is already helping.",
      )],
      links: [officeDirectory, admin("administrative-staff-directory", "Administrative staff directory"), admin("university-divisions", "University divisions")],
    }),
];

function admissions(category: string, slug: string, title: string, bn: string, description: string, body: string, options: PageOptions = {}) {
  return page("admissions", category, slug, title, bn, description, body, options);
}

const admissionsOffice = admission("admissions-office-contacts", "Admissions office contacts");
const admissionGuide = admission("application-guide", "Application guide");
const eligibility = admission("eligibility-criteria", "Eligibility criteria");
const testInformation = admission("admission-test-information", "Admission test information");
const resultInformation = admission("admission-results", "Admission results");

const admissionPages: PublicSeedItem[] = [
  admissions("Start here", "admissions-overview", "Admission overview", "ভর্তি পরিচিতি",
    "Compare routes into undergraduate, graduate and international study.",
    "Begin with a program. Use its level, preparation and course structure to decide which admission guidance to read. The applicant workspace accepts a sample statement and keeps a private record of your application.",
    { image: "campus", sections: [table("Plan your application", ["Stage", "Next step"], [
      ["Explore", "Compare programs and read the award and department information."],
      ["Prepare", "Review the correct level and assemble the information needed for your statement."],
      ["Apply", "Open the applicant workspace, save a draft and review it before submitting."],
      ["Follow up", "Return to the same workspace and review the application's status."],
    ])], links: [programs, eligibility, admissionGuide, apply] }),
  admissions("Study pathways", "undergraduate-admission", "Undergraduate admission", "স্নাতক ভর্তি",
    "Prepare for an application to a first academic degree.",
    "Undergraduate guidance starts with the types of preparation expected for the chosen award. Compare degree content and course progression before writing the application statement.",
    { sections: [checklist("Prepare for this route", "Identify the intended undergraduate program.", "Review prior study and subject preparation shown on the program page.", "Describe which academic topics interest you and include an example of relevant work.")],
      links: [link("Undergraduate programs", "/programs?level=Undergraduate"), eligibility, apply] }),
  admissions("Study pathways", "graduate-admission", "Graduate admission", "স্নাতকোত্তর ভর্তি",
    "Prepare to describe prior degree study and interests for advanced coursework.",
    "Graduate applications should explain the relationship between previous academic work and the intended program. Check the program details for preparation and the balance of coursework or project study.",
    { sections: [checklist("Graduate preparation", "Record your prior degree and relevant modules.", "Identify the part of the course or research pathway you want to pursue.", "Describe a project or experience that shows readiness for graduate study.")],
      links: [link("Postgraduate programs", "/programs?level=Postgraduate"), eligibility, apply] }),
  admissions("Study pathways", "international-admission", "International admission", "আন্তর্জাতিক ভর্তি",
    "Plan qualification review, language preparation and arrival support.",
    "Applicants with qualifications from another education system should compare the program's entry guidance and ask which transcripts, translations or equivalents would be required. The demonstration publishes no immigration decisions or equivalency determinations.",
    { sections: [checklist("Plan before applying", "Identify the issuing institutions and qualification names.", "Check whether certified translations would be needed.", "Review student support and discuss any accommodation requests early.")],
      links: [life("international-student-support", "International student support"), admissionsOffice, apply] }),
  admissions("Application guidance", "eligibility-criteria", "Eligibility criteria", "আবেদনের যোগ্যতা",
    "Check which academic preparation and evidence an application may require.",
    "Program pages show the sample preparation for each award. An official entry decision would depend on approved program rules and the evidence reviewed by admissions.",
    { sections: [table("Preparation by pathway", ["Pathway", "Check before submitting"], [
      ["Undergraduate", "The required level of prior study and any subject-specific preparation."],
      ["Graduate", "The prior degree or relevant experience appropriate to the program."],
      ["International", "Qualification equivalents, language evidence and translation requirements."],
    ])], links: [programs, admissionsOffice] }),
  admissions("Application guidance", "admission-instructions", "Admission instructions", "ভর্তি নির্দেশাবলি",
    "Use the application workspace to save, review and submit a statement.",
    "Start from your selected program or sign in from the application entry. A saved draft stays private and can be reopened. Submission sends the record to the admissions review queue.",
    { sections: [checklist("Before pressing Submit", "Confirm the selected program.", "Review the statement for relevant details and remove sensitive information.", "Save a draft if it is unfinished.", "After submission, sign in to review the recorded status.")],
      downloads: [file("Download the demonstration application checklist (PDF)", "application-checklist.pdf")], links: [admissionGuide, admission("admission-video-tutorials", "Video tutorials"), apply] }),
  admissions("Costs and support", "fee-structure", "Admission fee structure", "ভর্তি ফি কাঠামো",
    "Understand the categories that an official per-program cost schedule would contain.",
    "The demo publishes fee categories, with amounts left for authorized university information. Check the approved terms for when payments would be due and which adjustments might apply.",
    { sections: [table("Read a fee schedule", ["Category", "What it covers"], [
      ["Application and enrolment", "One-time administration tied to applying or joining a program."],
      ["Tuition", "Charges by term, credit or program, depending on the approved schedule."],
      ["Additional fees", "Facilities, assessment or services if listed by the university."],
      ["Adjustments", "Authorized waivers, scholarships and refund terms."],
    ])], links: [admission("scholarships-and-tuition-waivers", "Scholarships and tuition waivers"), admission("payment-instructions", "Payment instructions"), admin("accounts-and-finance-division", "Accounts and Finance Division")] }),
  admissions("Costs and support", "scholarships-and-tuition-waivers", "Scholarships and tuition waivers", "বৃত্তি ও টিউশন মওকুফ",
    "Prepare to review awards, required evidence and renewal conditions.",
    "Scholarship information should state who may apply, how the amount is calculated, the review period and whether there are continuing conditions.",
    { sections: [checklist("What to ask", "Does the award cover tuition or other costs?", "Does the application require academic evidence or a separate statement?", "Which deadline, renewal and notification terms apply?")],
      links: [admission("fee-structure", "Fee structure"), admissionsOffice] }),
  admissions("Tests and decisions", "admission-test-information", "Admission test information", "ভর্তি পরীক্ষার তথ্য",
    "Understand the test format, candidate instructions and access arrangements.",
    "An assessment notice should state required preparation, allowed materials and the venue or access information. The sample admissions workflow currently reviews a written statement in the portal.",
    { sections: [checklist("Read each approved test notice", "Confirm the program and intake.", "Check the format and reporting time.", "Check required identification and any accessibility arrangements.", "Use the published schedule to identify later changes.")],
      links: [admission("admission-test-schedule", "Test schedule"), admission("admit-card-information", "Admit card information"), resultInformation] }),
  admissions("Tests and decisions", "admission-test-schedule", "Admission test schedule", "ভর্তি পরীক্ষার সময়সূচি",
    "Find where an intake schedule and revisions would be posted.",
    "The demonstration has no live test bookings. A confirmed schedule would show the date, reporting time and location for each pathway and identify any later revision.",
    { sections: [table("How to use a published schedule", ["Field", "What to verify"], [
      ["Program or cohort", "Your intended pathway and application intake."],
      ["Reporting time", "The time to arrive or log in, which can precede the test start."],
      ["Location and access", "Venue, permitted entrance and accessible route or online instructions."],
      ["Revision", "Latest published date and any replacement notice."],
    ])], links: [link("Admission notices", "/explore/notices/category/admission"), testInformation, campusMap] }),
  admissions("Tests and decisions", "admit-card-information", "Admit card information", "প্রবেশপত্রের তথ্য",
    "Check what to verify if your assessment requires an official admit card.",
    "A real admit card would contain the authorized assessment and reporting details for the candidate. This demonstration does not issue admit cards. Use your private workspace to inspect the application itself.",
    { sections: [checklist("Check before test day", "Match the assessment, venue and schedule to the published notice.", "Confirm your name and candidate reference in the authorized record.", "Report discrepancies to the responsible office rather than editing an issued card.")],
      links: [admission("admission-test-schedule", "Test schedule"), admissionsOffice, portal] }),
  admissions("Tests and decisions", "admission-results", "Admission results", "ভর্তি পরীক্ষার ফলাফল",
    "Track your application decision and understand how published updates are announced.",
    "The applicant workspace shows the current status of your own submitted application. Admissions reviewers can record approved or declined decisions. The public site does not disclose individual application records.",
    { sections: [table("Workspace statuses", ["Status", "Meaning"], [
      ["Draft", "The record is saved privately and can still be edited."],
      ["Submitted", "The admissions team can review the application."],
      ["Approved or declined", "A reviewer has recorded a final demonstration decision."],
    ])], links: [portal, admission("selected-candidates", "Selected candidates"), admission("admission-waiting-lists", "Waiting list information")] }),
  admissions("Tests and decisions", "selected-candidates", "Selected candidates", "নির্বাচিত প্রার্থী",
    "Find out how a selection decision is communicated to the applicant.",
    "Sign in to the applicant workspace and look for an approved application and its related notification. The demonstration keeps selections private and does not publish candidate names.",
    { sections: [checklist("After a decision", "Confirm the program and intake.", "Read the decision and notification in the portal.", "Check an official offer, when supplied, for any conditions or response deadline.")],
      links: [portal, resultInformation, admission("admission-offer-letters", "Offer letters")] }),
  admissions("Tests and decisions", "admission-waiting-lists", "Admission waiting lists", "ভর্তির অপেক্ষমাণ তালিকা",
    "Understand how a waitlist notice would be used and where to follow updates.",
    "A waiting list would describe its scope, eligibility and the way applicants are contacted when a place becomes available. The demonstration uses submitted and final decision states and has no active waitlist.",
    { sections: [checklist("Follow a published waitlist", "Confirm the program and the date on the notice.", "Check whether an applicant must respond to remain eligible.", "Monitor official updates and keep private account details confidential.")],
      links: [link("Admission notices", "/explore/notices/category/admission"), resultInformation, portal] }),
  admissions("Tests and decisions", "admission-offer-letters", "Admission offer letters", "ভর্তির অফার লেটার",
    "Review the fields and next steps that an authorized offer letter would include.",
    "An approved demonstration application shows a status and notification in the workspace. An institutional offer letter would separately state the program, applicable conditions and response procedure.",
    { sections: [checklist("Check an authorized offer", "Confirm the issuing office, program and term.", "Review acceptance terms, follow-up steps and deadlines.", "Use secure channels for any supporting information or questions.")],
      links: [portal, admission("selected-candidates", "Selected candidates"), admissionsOffice] }),
  admissions("Costs and support", "payment-instructions", "Admission payment instructions", "ভর্তির পেমেন্ট নির্দেশিকা",
    "Learn how to verify official payment details and preserve a receipt.",
    "The demo accepts no payments. An institutional payment notice should identify the approved payment channel, amount, reference format and receipt procedure.",
    { sections: [checklist("Before making an institutional payment", "Check the amount against an authorized fee statement.", "Verify the destination through the finance office.", "Keep the official receipt and reference for your own records.")],
      links: [admission("fee-structure", "Fee structure"), admin("accounts-and-finance-division", "Accounts and Finance Division")] }),
  admissions("Application guidance", "credit-transfer", "Credit transfer", "ক্রেডিট স্থানান্তর",
    "Prepare evidence for review of learning completed at another institution.",
    "A credit transfer review compares previous learning with the receiving program's requirements. Plan for an academic review and request guidance before assuming a course will transfer.",
    { sections: [checklist("Prepare for academic review", "Identify the previous course, credit hours and grade.", "Locate an official syllabus and learning outcomes.", "Map the previous course to a requirement in the receiving program.")],
      downloads: [file("Download the credit transfer evidence worksheet (CSV)", "credit-transfer-worksheet.csv")], links: [programs, admin("academic-affairs-division", "Academic Affairs Division")] }),
  admissions("Help", "admission-faq", "Admission FAQ", "ভর্তি সংক্রান্ত প্রশ্ন",
    "Answers on starting an application, drafts and decisions.",
    "Use these answers to navigate the demonstration admissions process and its available records.",
    { sections: [detail("Can I continue an unfinished application?", "Yes. Save a draft from your applicant workspace and reopen it after signing back in."),
      detail("Can I edit a submitted statement?", "Submission sends the application to the review queue. Submitted statements cannot be changed through the draft editor."),
      detail("Where can I see a decision?", "Open the applicant workspace and check the status and notification area."),
      detail("Can someone else see my draft?", "The public website cannot see private drafts. The review queue displays only submitted applications.")],
      links: [admissionGuide, admissionsOffice, apply] }),
  admissions("Help", "admission-video-tutorials", "Admission video tutorials", "ভর্তি ভিডিও নির্দেশিকা",
    "Watch a captioned walkthrough of program selection and the applicant entry.",
    "This short demonstration shows how to choose a program and find the sign-in or account creation entry. A written guide describes the full submission and tracking workflow.",
    { media: {
      src: "/images/admissions-walkthrough.mp4", poster: "/images/admissions-walkthrough.webp", captions: "/images/admissions-walkthrough.vtt",
      title: "Finding a program and starting an online application",
      description: "Silent walkthrough with captions. Use the written instructions for the remaining application steps.",
    }, links: [admissionGuide, admission("admission-instructions", "Admission instructions"), apply] }),
  admissions("Help", "admissions-office-contacts", "Admissions office contacts", "ভর্তি দপ্তরের যোগাযোগ",
    "Find the right admissions route for application, program or decision enquiries.",
    "Prepare the program, application stage and question before seeking assistance. Use the applicant workspace for your own status and the public directory for program information.",
    { sections: [table("Choose a service", ["Question", "Where to start"], [
      ["Program choice or entry preparation", "Compare the program and eligibility pages."],
      ["Draft, submission or decision", "Open the applicant workspace and identify the record."],
      ["Office or service question", "Check the office directory for an approved contact."],
    ])], links: [article("contact", "admissions-support", "Admissions support"), officeDirectory, portal] }),
];

function quality(category: string, slug: string, title: string, bn: string, description: string, body: string, options: PageOptions = {}) {
  return page("iqac", category, slug, title, bn, description, body, options);
}

const qualityDocuments = iqac("iqac-documents", "Quality assurance documents");
const obeFramework = iqac("obe-framework", "OBE framework");
const improvement = iqac("quality-improvement-plans", "Quality improvement plans");
const qualityOffice = iqac("iqac-officials", "IQAC officials");

const iqacPages: PublicSeedItem[] = [
  quality("About and people", "about-iqac", "About IQAC", "আইকিউএসি পরিচিতি",
    "Explore the Institutional Quality Assurance Cell's review and improvement work.",
    "The sample IQAC model supports evidence-led review of teaching, services and program outcomes. It helps program teams gather evidence, identify changes and check whether actions improved the experience.",
    { image: "library", sections: [checklist("Review cycle", "Agree the question and evidence criteria.", "Review documentation and aggregate feedback.", "Plan improvements with an accountable owner.", "Check in the next cycle whether the action addressed the finding.")],
      links: [qualityOffice, qualityDocuments, improvement] }),
  quality("About and people", "iqac-director", "IQAC Director", "আইকিউএসি পরিচালক",
    "Find the role responsible for the quality assurance work plan.",
    "The Director coordinates the quality assurance timetable, supports collaboration with academic units and reports institutional findings through governance.",
    { sections: [checklist("Director's remit", "Agree the annual internal review priorities.", "Review evidence submitted by program teams.", "Track institution-wide improvement actions.")], links: [qualityOffice, iqac("iqac-committee", "IQAC Committee")] }),
  quality("About and people", "iqac-additional-director", "IQAC Additional Director", "আইকিউএসি অতিরিক্ত পরিচালক",
    "Find the role that coordinates review follow-through and staff development.",
    "The Additional Director supports evidence collection, workshop planning and follow-up with review teams. An institution can add the approved officeholder profile and contact record.",
    { sections: [checklist("Coordination responsibilities", "Arrange review meetings with program contacts.", "Help teams find usable evidence and templates.", "Track actions and surface barriers to completion.")], links: [iqac("iqac-director", "IQAC Director"), iqac("iqac-workshops", "IQAC workshops")] }),
  quality("About and people", "iqac-officials", "IQAC officials", "আইকিউএসি কর্মকর্তাবৃন্দ",
    "Identify responsibility for leadership, review coordination and administration.",
    "The directory describes roles by remit. Verified names, appointments and contact channels can be published by an authorized institution.",
    { sections: [table("Roles", ["Role", "Enquiry"], [
      ["Director", "Review priorities and governance reporting."],
      ["Additional Director", "Programme review scheduling, workshops and follow-up."],
      ["Quality coordination team", "Records, templates and documentation questions."],
    ])], links: [iqac("iqac-director", "Director"), iqac("iqac-additional-director", "Additional Director"), officeDirectory] }),
  quality("About and people", "iqac-committee", "IQAC Committee", "আইকিউএসি কমিটি",
    "Understand committee oversight, inputs and improvement decisions.",
    "A quality assurance committee coordinates academic and service representatives to review evidence. Published decisions should indicate the scope, decision and deadline while protecting personal information.",
    { sections: [checklist("Committee work", "Review documented findings and evidence gaps.", "Agree priorities and allocate owners for actions.", "Monitor completion and confirm evidence in a later cycle.")], links: [iqac("iqac-meetings", "IQAC meetings"), improvement] }),
  quality("Review and accreditation", "iqac-accreditation", "IQAC accreditation guidance", "আইকিউএসি অ্যাক্রেডিটেশন নির্দেশিকা",
    "Understand the evidence an institution needs for external quality review.",
    "External review assesses evidence against criteria defined by an accrediting body. The sample workflow separates internal readiness from an external award. It makes no claim of current accreditation.",
    { sections: [checklist("Prepare the evidence", "Confirm the review scope and the authority's current requirements.", "Record the date and owner of submitted evidence.", "Track any review findings and corrective actions.")],
      links: [article("about", "institutional-accreditation", "Institutional accreditation"), iqac("program-accreditation", "Program accreditation")] }),
  quality("Review and accreditation", "program-accreditation", "Program accreditation", "প্রোগ্রাম অ্যাক্রেডিটেশন",
    "Plan a documented review of learning outcomes, curriculum and assessments.",
    "Program review examines academic intent, how it is delivered and what evidence shows about attainment. Requirements depend on the approved discipline and review body.",
    { sections: [table("Program evidence", ["Evidence area", "Examples"], [
      ["Design", "Program specifications, curriculum map and entry criteria."],
      ["Delivery", "Course outlines, assessments and moderation records."],
      ["Outcomes", "Aggregated attainment measures and improvement actions."],
    ])], links: [obeFramework, iqac("self-assessment-reports", "Self-assessment reports")] }),
  quality("Review and accreditation", "outcome-based-education", "Outcome-based education", "ফলাফলভিত্তিক শিক্ষা",
    "Connect learning outcomes to assessments and improvement.",
    "Start by describing what learners should be able to do. Choose assessments that show those abilities, set a transparent standard and review the aggregate results.",
    { sections: [checklist("Apply the approach", "Write observable and achievable learning outcomes.", "Match outcomes to learning activities and assessments.", "Review attainment and revise the design where evidence warrants a change.")], links: [obeFramework, iqac("course-evaluation", "Course evaluation")] }),
  quality("Review and accreditation", "obe-framework", "OBE framework", "ওবিই কাঠামো",
    "Use the sample hierarchy that connects educational objectives, program outcomes and course outcomes.",
    "The framework tracks how evidence from individual courses contributes to program review. Course and program teams can adapt the template to authorized learning outcomes.",
    { sections: [table("Outcome levels", ["Level", "Purpose", "Evidence"], [
      ["PEO", "Longer-term program educational objective", "Graduate or employer feedback and program review."],
      ["PLO", "Program learning outcome", "Attainment evidence across courses and capstone work."],
      ["CLO", "Course learning outcome", "Assessment items and performance rubrics."],
    ])], downloads: [file("Download the outcomes mapping worksheet (CSV)", "outcomes-mapping.csv")], links: [iqac("outcome-based-education", "Outcome-based education"), programs] }),
  quality("Review and accreditation", "self-assessment-reports", "Self-assessment reports", "স্বমূল্যায়ন প্রতিবেদন",
    "Gather review evidence in a repeatable reporting structure.",
    "A self-assessment report documents what the unit set out to do, the evidence it used and where improvement is needed. The sample template supports internal use and leaves approval fields open.",
    { sections: [checklist("Report sections", "Scope and review cycle.", "Criteria, evidence, strengths and gaps.", "Priorities, owners and follow-up dates.")],
      downloads: [file("Download the self-assessment report outline (TXT)", "self-assessment-outline.txt")], links: [iqac("psac", "Program Self-Assessment Committee"), improvement] }),
  quality("Review and accreditation", "institutional-quality-assurance-reports", "Institutional quality assurance reports", "প্রাতিষ্ঠানিক গুণগত মানের প্রতিবেদন",
    "Review the information an institutional report should aggregate across units.",
    "An institutional report groups findings across faculties and services, distinguishes shared barriers from local ones and records what evidence supports each conclusion. No institutional findings are claimed for this demonstration.",
    { sections: [checklist("Reporting structure", "Period, methodology and units covered.", "Institutional findings drawn from documented evidence.", "Priorities, owners, milestones and next review.")],
      downloads: [file("Download the institutional quality report outline (TXT)", "institutional-quality-report-outline.txt")], links: [qualityDocuments, improvement] }),
  quality("Review and accreditation", "psac", "Program Self-Assessment Committee (PSAC)", "প্রোগ্রাম স্বমূল্যায়ন কমিটি",
    "Find the team responsibilities for a program self-assessment.",
    "The PSAC organizes the review at program level. It coordinates evidence, tests findings with stakeholders and records the proposed response.",
    { sections: [checklist("Working sequence", "Confirm the membership and scope.", "Review course and program records and aggregate feedback.", "Submit findings with evidence references and agree owners for actions.")],
      links: [iqac("self-assessment-reports", "Self-assessment reports"), improvement] }),
  quality("Activities", "iqac-meetings", "IQAC meetings", "আইকিউএসি সভা",
    "See how to read meeting agendas, decisions and follow-up records.",
    "The demonstration publishes the structure used for committee activities. Approved dates and minutes can be added when a real meeting schedule is supplied.",
    { sections: [checklist("What to publish", "Meeting scope and agenda.", "Summaries of approved decisions.", "An action owner and follow-up point for each decision.")],
      links: [iqac("iqac-committee", "IQAC Committee"), iqac("iqac-events", "IQAC events")] }),
  quality("Activities", "iqac-workshops", "IQAC workshops", "আইকিউএসি কর্মশালা",
    "Explore hands-on activities for evidence review and curriculum design.",
    "A workshop should give participants an artefact to improve. The sample exercise uses a course outcome, an assessment question and a rubric to test alignment.",
    { sections: [checklist("Workshop practice", "Bring a learning outcome and an assessment task.", "Map the task to observable evidence of learning.", "Revise the task or rubric in response to peer feedback.")],
      links: [obeFramework, link("Workshop listings", "/explore/events/category/workshops")] }),
  quality("Activities", "iqac-training-programs", "IQAC training programs", "আইকিউএসি প্রশিক্ষণ কর্মসূচি",
    "Find development activities for program review, feedback and assessment design.",
    "Training supports people who prepare evidence, review course design or coordinate improvement. Participants work through a sample document they can adapt for their own context.",
    { sections: [table("Example training topics", ["Topic", "Practice outcome"], [
      ["Assessment design", "Check whether a task and rubric align with a learning outcome."],
      ["Program review", "Record evidence, distinguish findings and assign actions."],
      ["Survey analysis", "Interpret aggregated response patterns without exposing individuals."],
    ])], links: [iqac("iqac-workshops", "Workshops"), iqac("academic-guidance", "Academic guidance")] }),
  quality("Activities", "iqac-seminars", "IQAC seminars", "আইকিউএসি সেমিনার",
    "Find discussions about assessment, review and continuous improvement.",
    "Seminars offer a forum for sharing outcomes and case studies. A published seminar entry should identify its audience, discussion topic, access information and facilitator.",
    { sections: [checklist("Possible themes", "Assessing group work fairly.", "Responding to course feedback.", "Sharing accessible academic guidance.")],
      links: [link("Seminar listings", "/explore/events/category/seminars"), iqac("iqac-events", "IQAC events")] }),
  quality("Activities", "academic-guidance", "IQAC academic guidance", "একাডেমিক নির্দেশনা",
    "Find resources for outcome design, assessment and documentation.",
    "Program and course teams can begin with the publishing templates, then agree which evidence demonstrates progress for their own academic context.",
    { sections: [checklist("Review a course outline", "State observable outcomes and a clear weekly structure.", "Explain how assessment results contribute to the final decision.", "Make dates, resources and accessible participation guidance easy to find.")],
      links: [obeFramework, qualityDocuments, iqac("course-evaluation", "Course evaluation")] }),
  quality("Feedback and improvement", "student-surveys", "Student surveys", "শিক্ষার্থী জরিপ",
    "Review example questions about teaching, resources and student support.",
    "The sample student feedback instrument can be downloaded for classroom discussion. It includes questions about access and clarity. This public page does not submit responses.",
    { sections: [checklist("Topics", "Clarity of course expectations and feedback.", "Access to course materials and support.", "Changes that would help students participate.")],
      downloads: [file("Download sample survey instruments (CSV)", "survey-instruments.csv")], links: [iqac("course-evaluation", "Course evaluation"), improvement] }),
  quality("Feedback and improvement", "faculty-surveys", "Faculty surveys", "শিক্ষক জরিপ",
    "Review example prompts about course delivery, review and support.",
    "Faculty feedback can reveal resource or process barriers that prevent course teams from implementing academic changes. The sample instrument is an offline template.",
    { sections: [checklist("Topics", "Time and resources needed for curriculum review.", "Clarity of teaching and assessment guidance.", "Practical assistance for accessible delivery.")],
      downloads: [file("Download sample survey instruments (CSV)", "survey-instruments.csv")], links: [iqac("iqac-training-programs", "Training programs"), improvement] }),
  quality("Feedback and improvement", "employer-surveys", "Employer surveys", "নিয়োগদাতা জরিপ",
    "Review example questions about observable graduate capabilities.",
    "Where employer input is appropriate, ask about specific tasks and changes in the workplace. Use aggregated findings and consider the scope and limitations of responses.",
    { sections: [checklist("Topics", "Communication and teamwork in common tasks.", "Discipline-specific practical ability.", "New work requirements that could inform a program review.")],
      downloads: [file("Download sample survey instruments (CSV)", "survey-instruments.csv")], links: [iqac("outcome-based-education", "Outcome-based education"), improvement] }),
  quality("Feedback and improvement", "course-evaluation", "Course evaluation", "কোর্স মূল্যায়ন",
    "Plan a review of course design with feedback and attainment evidence.",
    "Course reviews look at how learners experience the course and what assessment evidence indicates. Interpret observations together and share aggregated results without identifying individuals.",
    { sections: [checklist("Record a course review", "Compare assessment results to the course learning outcomes.", "Summarize recurring feedback and describe evidence limitations.", "Set one improvement, name its owner and choose a review point.")],
      downloads: [file("Download the course review worksheet (CSV)", "course-evaluation.csv")], links: [iqac("student-surveys", "Student surveys"), improvement] }),
  quality("Feedback and improvement", "quality-improvement-plans", "Quality improvement plans", "মানোন্নয়ন পরিকল্পনা",
    "Turn review findings into traceable actions and verify the results.",
    "An improvement plan records the problem, intended outcome, responsible role, milestones and a review method. Later checks should verify whether the action changed the outcome.",
    { sections: [table("Worked example", ["Finding", "Action", "Check"], [
      ["Instructions are difficult to locate", "Use one consistent place for instructions and link from the course outline.", "Ask participants to find instructions during the next review."],
      ["Review evidence is inconsistent", "Introduce a shared evidence register and annual review date.", "Audit a small sample of entries in the next review cycle."],
    ])], downloads: [file("Download the improvement action tracker (CSV)", "improvement-plan.csv")], links: [iqac("self-assessment-reports", "Self-assessment reports"), qualityDocuments] }),
  quality("Updates and resources", "iqac-news", "IQAC news", "আইকিউএসি সংবাদ",
    "Find stories about review practice and changes to teaching support.",
    "IQAC news provides context around review activities and academic support changes. Use the public news directory for dated stories, and use formal notices for dates or requirements that affect an activity.",
    { links: [link("University news", "/explore/news"), iqac("iqac-notices", "IQAC notices"), improvement] }),
  quality("Updates and resources", "iqac-notices", "IQAC notices", "আইকিউএসি নোটিশ",
    "Find formal notices about quality review activities and schedules.",
    "Refer to the dated notice and any replacement before acting on a deadline. The notice board collects published IQAC updates by category.",
    { links: [link("IQAC notices on the notice board", "/explore/notices/category/iqac"), iqac("iqac-events", "IQAC events")] }),
  quality("Updates and resources", "iqac-events", "IQAC events", "আইকিউএসি অনুষ্ঠান",
    "Find the calendar and related activities for quality assurance.",
    "The events directory supplies dated schedules, venue information and organizer details when events are published. The workshop and seminar pages describe the activity formats.",
    { links: [link("University event calendar", "/explore/events"), iqac("iqac-workshops", "Workshops"), iqac("iqac-seminars", "Seminars")] }),
  quality("Updates and resources", "iqac-gallery", "IQAC gallery", "আইকিউএসি গ্যালারি",
    "Explore sample settings for working groups, training and academic review.",
    "Browse four illustrative photographs of campus spaces where a quality assurance workshop or evidence review could take place.",
    { gallery: "campus", links: [campusGallery, iqac("iqac-workshops", "IQAC workshops")] }),
  quality("Updates and resources", "iqac-documents", "IQAC documents", "আইকিউএসি নথিপত্র",
    "Find the editable resources that support program and institutional review.",
    "Choose a document based on whether you are preparing course evidence, writing a self-assessment or following up on changes.",
    { sections: [table("Find the right resource", ["Task", "Resource"], [
      ["Map course and program outcomes", "The OBE framework and outcomes mapping worksheet."],
      ["Report review evidence", "The sample self-assessment and institutional quality report outlines."],
      ["Follow up on action", "The quality improvement plan and action tracker."],
    ])], links: [obeFramework, iqac("self-assessment-reports", "Self-assessment reports"), iqac("iqac-downloads", "All downloads")] }),
  quality("Updates and resources", "iqac-downloads", "IQAC downloads", "আইকিউএসি ডাউনলোড",
    "Download editable sample worksheets for evidence, feedback and improvements.",
    "The templates are suitable for demonstration and local editing. Keep personal and unpublished assessment information out of public copies.",
    { downloads: [
      file("Outcomes mapping (CSV)", "outcomes-mapping.csv"), file("Self-assessment report outline (TXT)", "self-assessment-outline.txt"),
      file("Institutional quality report outline (TXT)", "institutional-quality-report-outline.txt"), file("Survey instruments (CSV)", "survey-instruments.csv"),
      file("Course evaluation (CSV)", "course-evaluation.csv"), file("Improvement action tracker (CSV)", "improvement-plan.csv"),
    ], links: [qualityDocuments, improvement] }),
];

function campus(category: string, slug: string, title: string, bn: string, description: string, body: string, options: PageOptions = {}) {
  return page("campus-life", category, slug, title, bn, description, body, options);
}

const clubs = life("clubs-and-societies", "Student clubs and societies");
const welfare = life("student-affairs", "Student affairs and support");
const accessibility = life("accessibility-facilities", "Accessibility facilities");
const eventCalendar = link("University events", "/explore/events");
const residence = life("residential-halls", "Residential halls");

const campusPages: PublicSeedItem[] = [
  campus("Campus and facilities", "campus-overview", "Campus overview", "ক্যাম্পাস পরিচিতি",
    "Plan how to find teaching, study and student support spaces.",
    "Start at the courtyard and explore the sample academic, library and student spaces. The campus tour uses illustrative photographs and the map shows the demonstration layout.",
    { image: "campus", sections: [table("Plan a visit", ["Space", "What to explore"], [
      ["Courtyard", "Orient yourself to the public campus and main meeting spaces."],
      ["Library", "Browse study spaces, collections and research support."],
      ["Studios", "See facilities associated with collaborative teaching and research."],
    ])], links: [campusMap, campusTour, life("campus-facilities", "Campus facilities")] }),
  campus("Campus and facilities", "campus-facilities", "Campus facilities", "ক্যাম্পাস সুবিধাসমূহ",
    "Compare the facilities for study, research, participation and rest.",
    "Facilities support different kinds of work. The directory connects each space to its public guidance so a visitor can check access, services and use before a visit.",
    { image: "courtyard", sections: [table("Facilities at a glance", ["Facility", "Use"], [
      ["Library and reading rooms", "Quiet study, research support and group discussion."],
      ["Student studios", "Practical work, equipment demonstrations and teamwork."],
      ["Recreation and worship spaces", "Participation, reflection and community activities."],
    ])], links: [life("university-library", "University library"), life("student-studios", "Student studios"), life("prayer-facilities", "Prayer facilities"), accessibility] }),
  campus("Student support", "student-affairs", "Student affairs", "শিক্ষার্থী বিষয়ক সেবা",
    "Find support, student representation and ways to participate.",
    "Student Affairs is a starting point for questions that extend beyond a single course or department. Begin by identifying whether the question concerns participation, wellbeing or access.",
    { sections: [table("Find support", ["Need", "Public route"], [
      ["Join or organize an activity", "Start with student clubs or organizations."],
      ["Discuss participation barriers", "Consult accessibility facilities and relevant support."],
      ["Find wellbeing support", "Read counselling and campus medical guidance."],
    ])], links: [clubs, life("student-counselling", "Student counselling"), accessibility, admin("student-affairs-division", "Student Affairs Division")] }),
  campus("Activities", "cultural-activities", "Cultural activities", "সাংস্কৃতিক কার্যক্রম",
    "Discover campus performances, readings and hands-on cultural events.",
    "Student-led cultural activities may include readings, performing arts and workshops. Published event records provide participation, venue and schedule details when available.",
    { sections: [checklist("Take part", "Explore published events and check whether you need to register.", "Confirm the venue and arrival time.", "Contact the relevant student organization if you want to propose an activity.")],
      links: [link("Cultural events", "/explore/events/category/cultural"), life("student-organizations", "Student organizations")] }),
  campus("Activities", "campus-sports", "Campus sports", "ক্যাম্পাস ক্রীড়া",
    "Find how recreation, training and student sport can be organized.",
    "The sports information structure covers casual recreation, team practice and organized events. Available facilities and confirmed activities can be published in the calendar.",
    { sections: [checklist("Before participating", "Check the activity's expected skill level and access arrangements.", "Use approved facility guidance and keep shared spaces clear.", "Confirm timing, equipment and organizer details.")],
      links: [eventCalendar, life("student-competitions", "Student competitions")] }),
  campus("Activities", "student-competitions", "Student competitions", "শিক্ষার্থী প্রতিযোগিতা",
    "Prepare for showcases, practical challenges and team competitions.",
    "Competition notices should explain who can enter, what work must be submitted and how it will be reviewed. Categories may include debate, design, research and sports.",
    { sections: [checklist("Read the entry instructions", "Check eligibility, team size and deadlines.", "Read the judging criteria before deciding what to submit.", "Confirm which work and results may be displayed publicly.")],
      links: [eventCalendar, life("student-achievements", "Student achievements")] }),
  campus("Activities", "student-achievements", "Student achievements", "শিক্ষার্থীদের অর্জন",
    "Read an example of how student work and achievement can be documented.",
    "A published achievement can explain what students accomplished, what evidence is available and how the result contributed to learning. Individuals' names require consent before publication.",
    { image: "community", links: [article("about", "community-design-showcase", "Community design showcase"), link("University news", "/explore/news")] }),
  campus("Student support", "student-counselling", "Student counselling", "শিক্ষার্থী কাউন্সেলিং",
    "Find ways to ask for wellbeing support and discuss confidentiality.",
    "A wellbeing service may help students plan support or find another qualified service. This page explains the service route. The demonstration does not receive clinical, personal or emergency information.",
    { sections: [checklist("Prepare for a private conversation", "Ask about the service's confidentiality policy and scope.", "Share individual information through an authorized channel.", "For urgent help, use the appropriate local emergency or support service.")],
      links: [welfare, officeDirectory] }),
  campus("Student support", "medical-center", "Medical center", "মেডিকেল সেন্টার",
    "Understand the information normally published for on-campus health support.",
    "A medical center service page would identify opening times, eligibility and contact channels. This demonstration does not provide diagnosis, appointments or emergency response.",
    { sections: [checklist("Check before a campus visit", "Confirm the published contact method and opening times.", "Confirm access arrangements and which services are available.", "Use local emergency services for emergencies.")],
      links: [officeDirectory, emergencyContacts] }),
  campus("Campus and facilities", "campus-cafeteria", "Campus cafeteria", "ক্যাম্পাস ক্যাফেটেরিয়া",
    "Find where dining information, access and dietary guidance belong.",
    "The facilities directory can publish approved dining hours, menu details and access information once supplied. Visitors should ask food service staff directly about ingredients.",
    { sections: [checklist("Before visiting a cafeteria", "Check opening hours for the day.", "Confirm access to seating and facilities.", "Use verified ingredient information when making dietary choices.")],
      links: [campusMap, life("campus-facilities", "Campus facilities")] }),
  campus("Residences and travel", "student-accommodation", "Student accommodation", "শিক্ষার্থী আবাসন",
    "Plan for arrival, facilities and student support before seeking accommodation.",
    "Accommodation guidance should explain the available residence types, eligibility, application timeline and policies. This demonstration does not accept room bookings.",
    { sections: [checklist("Plan accommodation", "Review residence facilities and campus transport.", "Ask about eligibility and the expected check-in process.", "Discuss accessibility or welfare needs through the appropriate office.")],
      links: [residence, admin("student-hall-administration", "Student Hall Administration"), accessibility] }),
  campus("Residences and travel", "residential-halls", "Residential halls", "আবাসিক হল",
    "Find the responsibilities, facilities and expectations associated with campus residences.",
    "A hall profile should explain its facilities, how to report a repair and who handles arrival or welfare questions. The sample guide lists the information to confirm before making arrangements.",
    { sections: [table("Residence support", ["Need", "Responsible area"], [
      ["Check-in and room handover", "Hall administration."],
      ["Repairs and facilities", "Hall administration and maintenance."],
      ["Participation and wellbeing", "Student support or accessibility services."],
    ])], links: [life("student-accommodation", "Student accommodation"), admin("student-hall-administration", "Hall administration")] }),
  campus("Residences and travel", "campus-transport", "Campus transport", "ক্যাম্পাস পরিবহন",
    "Plan a journey to campus and find the right route information.",
    "Check published boarding points and schedules before travel, especially around holidays or special events. The transport directory contains the example services and schedule information.",
    { sections: [checklist("Plan a trip", "Choose a route and boarding point.", "Check the latest dated schedule and any special notice.", "Confirm accessible boarding arrangements if needed.")],
      links: [transport, campusMap] }),
  campus("Campus and facilities", "prayer-facilities", "Prayer facilities", "প্রার্থনার সুবিধা",
    "Find guidance on shared quiet, reflection and prayer spaces.",
    "Approved facilities information should state the location, access arrangements and any shared-space expectations. Visitors can use the campus map to orient themselves and consult facilities support for verified room information.",
    { sections: [checklist("Using shared spaces", "Observe posted room access and use guidance.", "Keep entrances and pathways clear.", "Discuss specific accessibility needs with the responsible office.")],
      links: [campusMap, life("campus-facilities", "Campus facilities"), accessibility] }),
  campus("Student support", "campus-security", "Campus security", "ক্যাম্পাস নিরাপত্তা",
    "Find guidance on visiting campus, reporting concerns and locating emergency information.",
    "Campus security information helps visitors plan authorized access and find a service for safety concerns. This demo does not report incidents or contact responders.",
    { sections: [checklist("Visiting and reporting", "Use designated public entrances and follow posted access guidance.", "Report the location and type of a safety concern to the appropriate office.", "For an emergency, use the local emergency service.")],
      links: [admin("security-affairs", "Security Affairs"), campusMap, emergencyContacts] }),
  campus("Student support", "accessibility-facilities", "Accessibility facilities", "প্রবেশগম্যতার সুবিধা",
    "Plan access to campus, public events and learning spaces.",
    "Check a route before arrival and contact the relevant service if you need an adjustment. The public site collects access information and outlines the types of support that can be verified.",
    { sections: [checklist("Plan access", "Check step-free routes and transport options.", "Ask about accessible seating and facilities for a published event.", "Use the service directory to discuss a specific adjustment through an approved channel.")],
      links: [campusMap, transport, link("Website accessibility statement", "/explore/services/accessibility-statement")] }),
  campus("Student support", "international-student-support", "International student support", "আন্তর্জাতিক শিক্ষার্থী সহায়তা",
    "Prepare for arrival, orientation and practical support when joining the university.",
    "International support connects university guidance about arrival with academic and community services. For immigration requirements consult the competent authority directly.",
    { sections: [checklist("Prepare for arrival", "Check which academic and identity records the program requires.", "Plan orientation, accommodation and the route to campus.", "Identify the responsible office for academic or welfare questions.")],
      links: [admission("international-admission", "International admission"), life("student-accommodation", "Accommodation"), admin("international-affairs-and-student-welfare", "International Affairs and Student Welfare")] }),
  campus("Activities", "student-organizations", "Student organizations", "শিক্ষার্থী সংগঠন",
    "Find student representation, activity coordination and organizational guidance.",
    "A student organization entry describes its purpose, activities, participation route and responsible contact. New organizations can use the published guidance to prepare a proposal.",
    { sections: [checklist("Preparing a proposal", "Define the purpose and who can participate.", "Explain event plans, resources and accessibility arrangements.", "Identify the adviser or office responsible for support.")],
      links: [clubs, welfare, eventCalendar] }),
  campus("Activities", "alumni-association", "Alumni association", "প্রাক্তন শিক্ষার্থী সমিতি",
    "Explore ways graduates could stay connected through mentoring and shared work.",
    "An alumni association can support professional exchange, community projects and mentoring. The demonstration alumni directory offers sample stories without claiming real members.",
    { sections: [checklist("Ways to participate", "Contribute a story about learning or community work.", "Join approved events and skills discussions.", "Offer mentoring through the institution's authorized channels.")],
      links: [link("Alumni stories", "/explore/alumni"), eventCalendar, officeDirectory] }),
];

/** Additional public publications. The database inserts these by slug without replacing edited rows. */
export const phase2Information: PublicSeedItem[] = [
  ...universityPages,
  ...administrationPages,
  ...admissionPages,
  ...iqacPages,
  ...campusPages,
];
