import type { PublicSeedItem } from "./public-seed";

type ServiceSection = "research" | "library" | "careers" | "transport";
type Detail = {
  heading: string;
  text?: string;
  items?: string[];
  columns?: string[];
  rows?: string[][];
};
type Resource = { label: string; href: string };

type PageOptions = {
  kind?: string;
  image?: string;
  details?: Detail[];
  links?: Resource[];
  downloads?: Resource[];
  properties?: Record<string, string>;
};

function publisher(section: ServiceSection, defaultCategory: string) {
  return function page(
    slug: string,
    title: string,
    titleBn: string,
    description: string,
    body: string,
    options: PageOptions = {},
  ): PublicSeedItem {
    const { kind = "article", image, details, links, downloads, properties } = options;
    return {
      slug, title, description, body, kind,
      meta: {
        section,
        category: defaultCategory,
        titleBn,
        ...(image ? { image: "/images/" + image + ".webp" } : {}),
        ...(details ? { sections: JSON.stringify(details) } : {}),
        ...(links ? { links: JSON.stringify(links) } : {}),
        ...(downloads ? { downloads: JSON.stringify(downloads) } : {}),
        ...properties,
      },
    };
  };
}

function pageLink(section: ServiceSection, slug: string, label: string): Resource {
  return { label, href: "/explore/" + section + "/" + slug };
}

function document(filename: string, label: string): Resource {
  return { label, href: "/documents/" + filename };
}

const research = publisher("research", "Research information");
const portfolio = publisher("research", "Research projects");
const library = publisher("library", "Library services");
const collections = publisher("library", "Collections");
const careers = publisher("careers", "Recruitment information");
const transport = publisher("transport", "Travel information");

const ethicsChecklist = document("sample-research-checklist.txt", "Download the research planning checklist");
const researchDirectory: PublicSeedItem[] = [
  research("research-overview", "Research overview", "গবেষণা পরিচিতি",
    "Find research groups, practical guidance, funding and ways to share results.",
    "Alderwick's demonstration portfolio connects academic research with teaching and community questions. Start with a centre or project, then use the research office guidance to build a proposal and plan how to report the results.", {
      image: "lab",
      links: [
        pageLink("research", "research-and-publication-center", "Centre for Research and Publication"),
        pageLink("research", "research-centers", "Research centres"),
        pageLink("research", "research-funding", "Funding and support"),
      ],
    }),
  research("research-and-publication-center", "Centre for Research and Publication", "গবেষণা ও প্রকাশনা কেন্দ্র",
    "Support for proposals, methods, dissemination and publication.",
    "The demonstration centre is the entry point for research support. Bring a short description of your question, participants or data, likely expenses and intended audience so the support team can direct you to the appropriate guidance.", {
      details: [
        { heading: "Before you start", items: ["Describe a question and explain who could benefit.", "Identify resources, deadlines and approvals.", "Agree on data stewardship and authorship."] },
        { heading: "After the work", text: "Identify a suitable journal or conference, prepare a reproducible account of your methods and check any restrictions on sharing data." },
      ],
      downloads: [ethicsChecklist],
      links: [pageLink("research", "research-guidelines", "Proposal guidance"), pageLink("research", "publications", "Publication routes")],
    }),
  research("research-centers", "Research centres", "গবেষণা কেন্দ্রসমূহ",
    "Explore the demonstration centres and their areas of enquiry.",
    "Centres organize shared work around recurrent questions. The Centre for Applied Inquiry combines community observation, data analysis and design. Its project briefs set out the question, methods and intended outputs before formal work begins.", {
      links: [pageLink("research", "applied-research-center", "Centre for Applied Inquiry"), pageLink("research", "research-laboratories", "Research laboratories")],
    }),
  research("research-institutes", "Research institutes", "গবেষণা ইনস্টিটিউট",
    "Learn how longer-term research programmes can be organized.",
    "A research institute can support a multi-year theme, shared training and a programme of external collaboration. This demonstration page describes the institute model. The university can add approved institute names and lines of contact here.", {
      details: [{ heading: "Institute profile", items: ["Research theme and programme scope", "Participating academic units", "Shared equipment and training", "Scholarly outputs and opportunities"] }],
      links: [pageLink("research", "research-collaborations", "Research collaborations")],
    }),
  research("research-laboratories", "Research laboratories", "গবেষণাগার",
    "Discover the spaces used for field analysis, prototyping and collaborative research.",
    "The sample laboratory portfolio has a methods studio for reproducible data analysis and a prototyping studio for designing and testing practical changes. Discuss equipment access and training with the relevant academic group before scheduling work.", {
      image: "lab",
      details: [{ heading: "Prepare for a laboratory session", items: ["Confirm supervision and induction arrangements.", "Review equipment handling instructions and accessibility needs.", "Record the protocol and any departures from it."] }],
      links: [pageLink("research", "research-ethics", "Research ethics"), pageLink("research", "ongoing-research", "Ongoing research")],
    }),
  research("research-policies", "Research policies", "গবেষণা নীতিমালা",
    "Policy areas for responsible conduct, sharing and accountability.",
    "Use this overview to identify which decisions require a published university policy. The example policy areas cover data governance, consent, conflicts of interest, authorship, intellectual property and correction of the research record.", {
      details: [{ heading: "Policy checklist", columns: ["Topic", "What to verify"], rows: [
        ["Data", "Permitted access, retention and release conditions"],
        ["Authorship", "Contribution, accountability and order of authors"],
        ["Conflicts", "Disclosure and independent review arrangements"],
        ["Corrections", "Process for correcting or withdrawing an output"],
      ] }],
      links: [pageLink("research", "research-ethics", "Ethics and participant care")],
    }),
  research("research-guidelines", "Research guidelines", "গবেষণা নির্দেশিকা",
    "Plan a well-defined and reproducible research project.",
    "Draft a research question, identify what evidence would answer it and show how your methods produce that evidence. Agree where materials and code will be kept so another member of the team can understand the work.", {
      details: [{ heading: "Proposal sequence", items: ["Define the question and intended benefit.", "Choose a method and identify its limits.", "Arrange approvals before data collection.", "Budget time for review and documentation.", "Prepare a dissemination plan."] }],
      downloads: [ethicsChecklist],
    }),
  research("research-funding", "Research funding", "গবেষণা অর্থায়ন",
    "Prepare a budget and understand the sample review process.",
    "A funding proposal links planned costs to a research question and explains how the work will be completed and reviewed. This guide describes the example process. The demonstration has no live funding call or grant offer.", {
      details: [
        { heading: "What the proposal should cover", items: ["A brief rationale and methods summary", "An itemized budget with a reason for each cost", "Named responsibility by project role", "Feasibility, ethical approvals and final reporting"] },
        { heading: "Review", text: "Reviewers consider fit, feasibility and value. The example decision record explains any revisions required before work starts." },
      ],
      links: [pageLink("research", "funded-projects", "Funded project example")],
    }),
  portfolio("funded-projects", "Funded projects", "অর্থায়িত গবেষণা প্রকল্প",
    "Read how a funded project documents its plan, milestones and outputs.",
    "The Accessible Wayfinding Study is a fictional funding record. It shows how a team would connect a small budget to site observations, participant sessions and revisions to a prototype guide.", {
      details: [{ heading: "Accessible Wayfinding Study", columns: ["Record", "Sample entry"], rows: [
        ["Award", "Demonstration internal seed award"],
        ["Status", "Project design and scheduling"],
        ["Output", "Public methods note and annotated campus route prototype"],
      ] }],
    }),
  portfolio("ongoing-research", "Ongoing research", "চলমান গবেষণা",
    "Read the current questions and next milestones in the sample research portfolio.",
    "The Readable Campus project asks what makes room signs and service directions easy to understand. The editorial record tracks the question, progress and the evidence needed before a result can be claimed.", {
      details: [{ heading: "Project milestone", columns: ["Stage", "Work"], rows: [
        ["Scoping", "Compare signs and identify common navigation tasks"],
        ["Evaluation", "Test draft directions with volunteers if approvals allow"],
        ["Reporting", "Describe which changes worked and where they need further testing"],
      ] }],
      links: [pageLink("research", "completed-research", "Completed research archive")],
    }),
  portfolio("completed-research", "Completed research", "সমাপ্ত গবেষণা",
    "Explore example final outputs and their evidence summaries.",
    "The Open Tables pilot is a sample completed study of collaborative study spaces. Its archive entry explains the observation method, gives an account of revisions made during the work and identifies the limits of the resulting suggestions.", {
      links: [pageLink("research", "publications", "Read the publications index"), pageLink("library", "institutional-repository", "Institutional repository")],
    }),
  research("publications", "Research publications", "গবেষণা প্রকাশনা",
    "Find articles, methods notes and reports in the university's example portfolio.",
    "Use the journals directory for current issues, the repository for deposited work and the researcher directory to explore areas of expertise. Each listing identifies its title, method or subject and available source.", {
      links: [pageLink("research", "academic-journals", "Academic journals"), pageLink("library", "institutional-repository", "Institutional repository")],
    }),
  research("academic-journals", "Academic journals", "একাডেমিক সাময়িকী",
    "Find aims and scope, author information and current issues.",
    "Browse the demonstration journals by subject. The Applied Inquiry Review includes an editorial board template, sample issue contents, an archive and fields for verified publication identifiers.", {
      links: [pageLink("research", "applied-inquiry-review", "Applied Inquiry Review"), pageLink("research", "journal-of-interdisciplinary-studies", "Journal of Interdisciplinary Studies")],
    }),
  research("international-conferences", "International conferences", "আন্তর্জাতিক সম্মেলন",
    "Browse sample calls for papers, schedules and attendance guidance.",
    "Conference pages connect submissions with review criteria, a draft programme and information for presenters. Published notices and schedules take precedence as soon as an organizer verifies the event.", {
      links: [pageLink("research", "methods-in-practice-symposium", "Methods in Practice Symposium"), pageLink("research", "global-research-forum", "International Research Forum")],
    }),
  research("research-collaborations", "Research collaborations", "গবেষণা সহযোগিতা",
    "Set up shared work across academic groups or institutions.",
    "Begin with a joint research question, a clear approach to contribution and a shared plan for data and publication. The sample collaboration record describes how teams can share methods while preserving independent responsibility.", {
      details: [{ heading: "Agreement topics", items: ["Scope, contribution and decision authority", "Access, travel and training needs", "Data transfer and authorship", "Communications, acknowledgement and dispute resolution"] }],
      links: [{ label: "International collaboration directory", href: "/explore/international" }],
    }),
  research("research-ethics", "Research ethics", "গবেষণা নৈতিকতা",
    "Account for consent, safety, privacy and the limits of your evidence.",
    "Start by identifying who or what could be affected by the research. Before recruitment or collection, document the audience, information given to participants, withdrawal procedure, privacy safeguards and expected risks.", {
      details: [{ heading: "Review and ongoing care", text: "Check the approval route, retain an understandable record of decisions and review any meaningful change to the approved method. Provide contact details and accessible materials for participants." }],
      downloads: [ethicsChecklist],
    }),
  research("researcher-directory", "Researcher directory", "গবেষক নির্দেশিকা",
    "Explore researchers by academic unit and subject.",
    "Profiles connect teaching and research interests with academic units and available publications. Search the university's directory by name or use a subject keyword to discover related profiles.", {
      links: [{ label: "Search faculty and staff profiles", href: "/people" }, pageLink("research", "research-centers", "Research centres")],
    }),
  research("research-achievements", "Research achievements", "গবেষণা অর্জন",
    "See examples of documented research and publication milestones.",
    "This demonstration records the production of a methods guide, publication of an issue and public presentation of an accessibility prototype. Add achievements together with verifiable evidence and attribution.", {
      links: [
        { label: "Community design showcase", href: "/explore/about/community-design-showcase" },
        pageLink("research", "applied-inquiry-review", "Applied Inquiry Review"),
      ],
    }),
];

const publicationProfiles: PublicSeedItem[] = [
  research("applied-inquiry-review", "Applied Inquiry Review", "ফলিত অনুসন্ধান পর্যালোচনা",
    "A demonstration journal for applied methods, practice reports and open materials.",
    "Applied Inquiry Review is a fictional scholarly publication. Read the editorial scope and example issue before preparing a contribution for discussion.", {
      kind: "journal",
      image: "library",
      properties: { category: "Journal profiles" },
      details: [
        { heading: "ISSN and DOI information", columns: ["Identifier", "Status"], rows: [
          ["Print ISSN", "Unassigned in this demonstration"], ["Online ISSN", "Unassigned in this demonstration"], ["DOI registration", "No demonstration articles are registered"],
        ] },
        { heading: "Editorial board", columns: ["Editorial role", "Responsibilities"], rows: [
          ["Editor-in-chief", "Scope, editorial decisions and integrity"],
          ["Methods editor", "Reproducibility and reporting standards"],
          ["Community editor", "Accessibility and applied relevance"],
        ] },
        { heading: "Aims and scope", text: "The series examines methods used to answer questions in learning, public space and service design. It welcomes reports that share what was tried, what changed and where uncertainty remains." },
        { heading: "Author guidelines", items: ["Provide a summary, methods, findings and limitations.", "Describe access to supporting data and materials.", "Disclose funding, competing interests and ethical approvals.", "Use an accessible format for figures and supplementary materials."] },
        { heading: "Current issue", text: "Sample issue 1 focuses on reliable field notes. It includes a methods note on campus interviews and a practice report on navigational signs." },
        { heading: "Issue archive", columns: ["Issue", "Theme", "Availability"], rows: [
          ["Sample issue 1", "Reliable field notes", "Current"], ["Preview collection", "Learning by observation", "Archive"],
        ] },
      ],
      downloads: [document("applied-inquiry-review-issues.txt", "Read sample issue and archive contents")],
    }),
  research("methods-in-practice-symposium", "Methods in Practice Symposium", "গবেষণাপদ্ধতি সম্মেলন",
    "A sample conference on how research methods travel between disciplines.",
    "The demonstration symposium is designed around comparing evidence, methods and limitations. Activities and dates illustrate a conference publication workflow.", {
      kind: "conference",
      image: "community",
      properties: { category: "Conference profiles", date: "2027-03-18", location: "Alderwick Research Studio (demo)" },
      details: [
        { heading: "Call for papers", text: "Propose a short paper or demonstration that explains a method, what it revealed and at least one limitation. Contributions in the sample schedule address field observation, teaching experiments and designing for accessibility." },
        { heading: "Deadlines", columns: ["Milestone", "Demonstration date"], rows: [
          ["Abstract submission", "27 January 2027"], ["Decision notification", "17 February 2027"], ["Event", "18 March 2027"],
        ] },
        { heading: "Committees", items: ["Programme committee: assess topic fit and clarity.", "Arrangements committee: coordinate access and room equipment.", "Ethics and accessibility reviewers: advise on participation and materials."] },
        { heading: "Speakers", text: "The illustrative schedule allocates an opening speaker, project presenters and a closing panel. Confirmed speakers can be added with permission when institutional data is available." },
        { heading: "Venue and programme", columns: ["Time (UTC+06:00)", "Session", "Space"], rows: [
          ["09:30", "Welcome and methods roundtable", "Research Studio"],
          ["11:00", "Field methods and early findings", "Research Studio"],
          ["14:00", "Peer feedback and open materials", "Project Room"],
          ["16:00", "Closing panel", "Research Studio"],
        ] },
        { heading: "Registration", text: "The registration guide describes what an organizer requests and how to ask about accessible participation. This sample conference accepts no registrations." },
      ],
      downloads: [
        document("methods-in-practice-poster.pdf", "Download the symposium poster (PDF)"),
        document("methods-in-practice-participation.txt", "Download sample participation and abstract guidance"),
      ],
    }),
];

const catalogueLink = pageLink("library", "opac-catalogue", "Search the library catalogue");
// Earlier public slugs remain stable and retain their stored copy and editorial metadata.
// Supply the information blocks when the record predates journal and conference profiles.
export function withLegacyResearchDetails(item: PublicSeedItem): PublicSeedItem {
  if (item.meta.section !== "research") return item;
  let details: Detail[];
  let downloads: Resource[] = [];
  switch (item.slug) {
    case "journal-of-interdisciplinary-studies":
      details = [
        { heading: "ISSN and DOI information", text: "This fictional journal has no assigned print or online ISSN or registered DOI." },
        { heading: "Editorial board", columns: ["Role", "Responsibility"], rows: [
          ["Editor-in-chief", "Set the interdisciplinary scope and oversee decisions."],
          ["Review editor", "Coordinate independent reviews and resolve declared conflicts."],
          ["Practice editor", "Review field notes, source permissions and data availability."],
        ] },
        { heading: "Aims and scope", text: "Compare how methods from separate disciplines illuminate a shared question. The sample journal welcomes methods notes, field reports and critical essays." },
        { heading: "Author guidelines", items: ["Describe the question and participating disciplines.", "Explain the method and limits of the evidence.", "Identify permissions, disclosures and available materials."] },
        { heading: "Current issue", text: "The sample issue on interpreting shared spaces pairs an observational field note with a comparative reading of recorded interviews." },
        { heading: "Issue archive", columns: ["Sample issue", "Theme"], rows: [["Preview issue", "Comparing field observation and participant accounts"]] },
      ];
      break;
    case "global-research-forum":
      details = [
        { heading: "Call for papers", text: "The sample call invites short accounts of research methods that other disciplines could repeat. Explain the question, supporting evidence and one limitation." },
        { heading: "Deadlines", text: "The illustrative sequence closes abstracts six weeks before the forum and sends decisions three weeks before it. This example has no scheduled intake." },
        { heading: "Committees", items: ["Programme committee reviews methods and session fit.", "Organising committee plans rooms, visitor access and event logistics."] },
        { heading: "Speakers", text: "The sample programme includes an opening research facilitator, two project presenters and a panel moderator. Named speakers would appear only after confirmation." },
        { heading: "Venue and programme", columns: ["Local time", "Illustrative session"], rows: [
          ["09:30", "Welcome and method comparisons"],
          ["11:00", "Small-group design sessions"],
          ["14:00", "Interdisciplinary discussion and closing panel"],
        ] },
        { heading: "Location and registration", text: "The sample venue is the campus Research Studio. The poster illustrates where an organizer would publish access and registration details. No registrations are accepted for this example." },
      ];
      downloads = [document("international-research-forum-poster.pdf", "Download the International Research Forum poster (PDF)")];
      break;
    default:
      return item;
  }
  const fallback = { sections: JSON.stringify(details), ...(downloads.length ? { downloads: JSON.stringify(downloads) } : {}) };
  return { ...item, meta: { ...fallback, ...item.meta } };
}

const libraryGuide = document("alderwick-library-guide.txt", "Download the library quick-start guide");
const libraryDirectory: PublicSeedItem[] = [
  library("library-overview", "Library overview", "গ্রন্থাগারের পরিচিতি",
    "Start with the catalogue, library services and practical guidance.",
    "Alderwick's demonstration central library supports reading, learning and research. The public catalogue includes original sample records for print items and publications. Use the services guide to plan a visit and learn where to start a search.", {
      image: "library",
      links: [catalogueLink, pageLink("library", "library-hours", "Library hours"), pageLink("library", "library-contact", "Library contact")],
    }),
  library("about-the-library", "About the library", "গ্রন্থাগার সম্পর্কে",
    "Learn how collections, reader services and research support work together.",
    "The library brings together materials for taught courses, independent study and research. Its sample service model includes a print collection, an open repository and reference support. The collection plan describes roles rather than making claims about institutional holdings.", {
      details: [{ heading: "Library priorities", items: ["Make relevant materials discoverable.", "Support responsible use of sources.", "Provide different environments for individual and group study."] }],
      links: [pageLink("library", "library-facilities", "Library study spaces"), pageLink("library", "library-statistics", "Catalogue statistics")],
    }),
  library("library-director", "Library director", "গ্রন্থাগার পরিচালক",
    "Read about responsibility for collections, accessibility and reader services.",
    "The director's office oversees collections, reader support, planning and accessibility. An approved name, biography and contact arrangement can be added to this role profile when the institution supplies them.", {
      details: [{ heading: "Office responsibilities", items: ["Collection development and evaluation", "Reader service standards", "Staff development and liaison with academic units"] }],
      links: [pageLink("library", "library-staff", "Library staff roles"), pageLink("library", "library-contact", "Library contact directory")],
    }),
  library("library-staff", "Library staff", "গ্রন্থাগারের কর্মীবৃন্দ",
    "Find the service roles that support visitors and researchers.",
    "The sample service directory distinguishes queries about reader accounts, searching and publication deposits. It contains role descriptions with no personal information.", {
      details: [{ heading: "Staff responsibilities", columns: ["Service", "What staff can help with"], rows: [
        ["Reader services", "Accounts, access arrangements and finding shelves"],
        ["Reference support", "Search strategies and source evaluation"],
        ["Repository administration", "Deposits, licence checks and metadata"],
      ] }],
      links: [pageLink("library", "library-contact", "Library contact information")],
    }),
  library("library-rules", "Library rules", "গ্রন্থাগারের নিয়মাবলি",
    "Read sample guidance on use of collections and shared study spaces.",
    "Respect the designated quiet and group study zones and return materials to the designated desk. For licensed digital resources, use the library's authorized sign-in and follow the licence conditions. Published borrowing periods and local rules require institutional approval.", {
      details: [{ heading: "Shared spaces", items: ["Use headphones for audio.", "Leave routes and study stations clear.", "Report a damaged item to the desk before borrowing."] }],
    }),
  library("library-services", "Library services", "গ্রন্থাগার সেবা",
    "Search, reference assistance, digital materials and repository support.",
    "Start at the catalogue to locate an item. Reference support can help you turn a research question into useful keywords and choose a more suitable source type. Repository support concerns the version, permission and metadata used for a deposit.", {
      links: [catalogueLink, pageLink("library", "library-user-guide", "User guide"), pageLink("library", "institutional-repository", "Institutional repository")],
    }),
  library("library-hours", "Library hours", "গ্রন্থাগারের সময়সূচি",
    "Check the distinction between reading-room times and desk services.",
    "The timetable below illustrates how library opening hours can be published. Hours shown are examples only. A live library would confirm term dates, closure notices and accessibility arrangements together.", {
      details: [{ heading: "Sample term-time hours", columns: ["Day", "Reading room", "Service desk"], rows: [
        ["Sunday–Thursday", "09:00–18:00", "09:30–17:00"], ["Friday–Saturday", "Illustrative closure", "Illustrative closure"],
      ] }],
      links: [{ label: "University notice board", href: "/explore/notices" }],
    }),
  library("library-facilities", "Library facilities", "গ্রন্থাগারের সুযোগ-সুবিধা",
    "Explore quiet study, group work and reference areas.",
    "The sample library has an individual reading area and a separate group table area. An information desk supports catalogue navigation and helps readers find formats that suit their needs.", {
      image: "library",
      links: [{ label: "See the library on the campus tour", href: "/explore/galleries/virtual-campus-tour" }, pageLink("library", "library-contact", "Accessibility enquiries")],
    }),
  library("library-statistics", "Library statistics", "গ্রন্থাগারের পরিসংখ্যান",
    "See counts derived from the published demonstration catalogue.",
    "These counts reflect records visible in this site's sample catalogue. The catalogue groups entries by format. A holdings report can separately account for copies, circulating items, licensed resources and other collections when institutional data is available.", {
      properties: { serviceView: "library-statistics" },
      links: [catalogueLink],
    }),
  library("opac-catalogue", "OPAC catalogue", "গ্রন্থাগার ক্যাটালগ",
    "Search published records by title, contributor, subject or call number.",
    "The open public access catalogue describes items in this demonstration collection. Search by a keyword and narrow the list by format. Open a record for its classification, location and access notes.", {
      properties: { serviceView: "opac" },
      links: [pageLink("library", "library-user-guide", "How to search the catalogue")],
    }),
  collections("electronic-resources", "E-resources", "ডিজিটাল গ্রন্থাগার সম্পদ",
    "Find e-books, journals and databases by format.",
    "Digital resources may be open, institutionally licensed or limited to a reading room. The sample collection illustrates each resource type and shows where licence and access information belongs.", {
      links: [
        pageLink("library", "electronic-books", "E-books"),
        pageLink("library", "electronic-journals", "E-journals"),
        pageLink("library", "online-databases", "Online databases"),
      ],
    }),
  collections("electronic-books", "E-books", "ই-বই",
    "Find online books by subject, contributor and readable format.",
    "Open sample e-book records describe format and access. Before consulting a licensed e-book, check its publisher's printing and downloading rules. Availability and institution sign-in conditions can differ by title.", {
      links: [pageLink("library", "working-with-field-notes", "Working with Field Notes"), catalogueLink],
    }),
  collections("electronic-journals", "E-journals", "ই-জার্নাল",
    "Discover online scholarly issues and publication information.",
    "Look up a journal by title and verify its coverage, current issue and access rights before looking for an article. Sample journals have fictional issue records with no claimed registration identifiers.", {
      links: [pageLink("research", "applied-inquiry-review", "Applied Inquiry Review"), catalogueLink],
    }),
  collections("online-databases", "Online databases", "অনলাইন ডেটাবেস",
    "Understand the different tools for bibliographic and full-text searches.",
    "A bibliographic database indexes citations and abstracts. A full-text collection provides the work itself under specific access terms. The sample library catalogue is searchable here. Licensed vendor services can be added after the institution verifies its subscriptions.", {
      links: [catalogueLink, pageLink("library", "library-user-guide", "Search techniques")],
    }),
  collections("institutional-repository", "Institutional repository", "প্রাতিষ্ঠানিক সংগ্রহশালা",
    "Discover deposited creative, academic and research material.",
    "A repository record specifies the work, creator, deposited version and access conditions. Deposit guidance covers rights verification and handling of sensitive data. Start with the example thesis or report records below.", {
      links: [pageLink("library", "theses-and-dissertations", "Theses and dissertations"), pageLink("library", "library-research-publications", "Research publications")],
    }),
  collections("theses-and-dissertations", "Theses and dissertations", "থিসিস ও অভিসন্দর্ভ",
    "Read example research abstracts and citation information.",
    "Thesis records describe the question, award type, date and the permitted version. Institutions can configure a public abstract during any embargo and publish the full work after rights review.", {
      links: [pageLink("library", "open-tables-thesis", "Open Tables, sample thesis"), catalogueLink],
    }),
  collections("library-research-publications", "Research publications", "গ্রন্থাগারের গবেষণা প্রকাশনা",
    "Find publications by title, subject and version.",
    "The publication collection describes works deposited by their authors or available through an authorized source. Read the access note before downloading or sharing a copy. Subject tags and source links help readers connect reports to related articles.", {
      links: [pageLink("research", "publications", "University research publications"), pageLink("library", "working-with-field-notes", "Working with Field Notes")],
    }),
  library("library-downloads", "Library downloads", "গ্রন্থাগারের ডাউনলোড",
    "Download reading, catalogue and citation guidance.",
    "Guides are supplied in plain text so readers can copy, print or open them with assistive technology. Sample resources explain how to turn a question into a search and record what you found.", {
      downloads: [libraryGuide, document("applied-inquiry-review-issues.txt", "Download the sample journal issue contents")],
    }),
  library("library-user-guide", "Library user guide", "গ্রন্থাগার ব্যবহার নির্দেশিকা",
    "Move from a search question to a verified source.",
    "Start with two or three terms from your topic. Try a simpler term if the search returns nothing. Filter by the type of source you need, then open a record and make a note of the call number or access condition.", {
      details: [{ heading: "A useful search record", items: ["Question and search terms", "Catalogue or database searched", "Useful subject words", "Title, contributor and location"] }],
      downloads: [libraryGuide],
      links: [catalogueLink],
    }),
  library("library-faq", "Library FAQ", "গ্রন্থাগারের সাধারণ প্রশ্ন",
    "Answers about finding an item, access and deposits.",
    "Use the catalogue and access notes first. Information about borrowing, licensing and opening hours should be confirmed before visiting a live library.", {
      details: [
        { heading: "How do I locate a copy?", text: "Find the title and open the record to read the format, shelf location and sample call number." },
        { heading: "What if a full-text link is unavailable?", text: "Check the item format and access note. A print record or a restricted citation may require library assistance." },
        { heading: "Can I share a deposited work?", text: "Confirm the version and access licence with the repository administrator." },
      ],
      links: [catalogueLink, pageLink("library", "library-contact", "Library support")],
    }),
  library("library-contact", "Library contact", "গ্রন্থাগারের যোগাযোগ",
    "Find the right library service for your enquiry.",
    "For access or catalogue advice, look for reader services. For records and licences, choose repository support. This fictional directory describes enquiry routes by role. It provides no live telephone or email contact.", {
      links: [pageLink("library", "library-staff", "Service roles"), { label: "University contacts", href: "/explore/contact" }],
    }),
];

function catalogueRecord(
  slug: string, title: string, titleBn: string, description: string, body: string,
  format: string, subject: string, callNumber: string, availability: string, options: PageOptions = {},
): PublicSeedItem {
  return collections(slug, title, titleBn, description, body, {
    ...options,
    kind: "library-record",
    properties: { ...options.properties, category: "Catalogue records", format, subject, callNumber, availability },
    details: [{ heading: "Catalogue record", columns: ["Field", "Value"], rows: [
      ["Format", format], ["Subject", subject], ["Call number", callNumber], ["Availability", availability],
      ["Contributor", options.properties?.contributor || "Alderwick demonstration collection"],
    ] }],
    links: [catalogueLink, ...(options.links ?? [])],
  });
}

const catalogue: PublicSeedItem[] = [
  catalogueRecord("working-with-field-notes", "Working with Field Notes", "মাঠ-নোট নিয়ে কাজ",
    "An example methods booklet on keeping an understandable research record.",
    "This digital booklet describes what to record during observation and how to distinguish an interpretation from a note about an observable event.",
    "E-book", "Observation and research methods", "DEMO RM 001", "Open sample", {
      downloads: [document("sample-research-checklist.txt", "Download the observation checklist")],
    }),
  catalogueRecord("reading-a-campus", "Reading a Campus", "ক্যাম্পাস পর্যবেক্ষণ",
    "A fictional book record for the study of public spaces.",
    "This sample print record illustrates how to locate a book by topic and shelf classification. The book's sample scope is the interpretation of signage, circulation and shared space.",
    "Print book", "Campus design and wayfinding", "DEMO UD 004", "Sample print reference"),
  catalogueRecord("inquiry-review-preview", "Applied Inquiry Review, Preview Collection", "অনুসন্ধান পর্যালোচনা প্রাকদর্শন",
    "A catalogue record for the journal's demonstration archive issue.",
    "The preview collection brings together sample topic descriptions for observational studies and the documentation needed to assess them.",
    "E-journal", "Scholarly methods", "DEMO J 001", "Open sample", {
      links: [pageLink("research", "applied-inquiry-review", "Open journal profile and issues")],
    }),
  catalogueRecord("open-tables-thesis", "Open Tables, sample thesis", "সম্মিলিত অধ্যয়নের নমুনা থিসিস",
    "An example thesis record about how students use shared study spaces.",
    "The fictional abstract describes a combination of room observation and short interviews, then explains why findings from one setting may not generalize. The listing shows what a thesis deposit can contain.",
    "Thesis", "Learning spaces and evaluation", "DEMO T 001", "Abstract available"),
];

const vacanciesLink = pageLink("careers", "job-vacancies", "Browse sample vacancies");
const recruitmentLink = pageLink("careers", "careers-online-application", "Open the recruitment form");
const careersDirectory: PublicSeedItem[] = [
  careers("career-overview", "Career overview", "ক্যারিয়ার পরিচিতি",
    "Explore the demonstration recruitment process and role families.",
    "The careers section illustrates how academic and professional opportunities can be published. Read each vacancy and its example requirements before starting a submission.", {
      image: "campus", links: [vacanciesLink, pageLink("careers", "career-application-guidelines", "Application guidance")],
    }),
  careers("job-vacancies", "Job vacancies", "চাকরির শূন্যপদ",
    "Browse academic and professional opportunities in the sample vacancy board.",
    "The vacancies below are fictional listings used to demonstrate recruitment. Each detail page explains sample responsibilities, selection criteria and next steps.", {
      properties: { serviceView: "vacancies" },
      links: [recruitmentLink],
    }),
  careers("faculty-recruitment", "Faculty recruitment", "শিক্ষক নিয়োগ",
    "Understand the teaching and research evidence used in academic applications.",
    "Faculty recruitment considers the academic field, the responsibilities of the role and evidence of teaching or research. A sample application describes one contribution and explains how it was assessed.", {
      links: [pageLink("careers", "faculty-studio-fellow", "Faculty Studio Fellow"), pageLink("careers", "career-job-requirements", "Job requirements")],
    }),
  careers("administrative-recruitment", "Administrative recruitment", "প্রশাসনিক নিয়োগ",
    "Learn about professional roles supporting university services.",
    "Administrative listings describe how a service uses records, handles public enquiries and works with other units. Before applying, identify one example where your work improved a service or made a process more reliable.", {
      links: [pageLink("careers", "collections-assistant", "Collections Assistant"), pageLink("careers", "career-job-requirements", "Job requirements")],
    }),
  careers("career-job-requirements", "Job requirements", "চাকরির যোগ্যতা",
    "Distinguish role responsibilities from essential and desirable criteria.",
    "Every listing gives a demonstration role summary and selection criteria. Consider the essential criteria first and identify a concrete example that demonstrates each relevant qualification or skill.", {
      details: [{ heading: "Read a vacancy in three steps", items: ["Review the tasks that define the role.", "Check the essential evidence requested.", "Prepare a short statement with concrete examples."] }],
      links: [vacanciesLink],
    }),
  careers("career-application-guidelines", "Application guidelines", "চাকরির আবেদন নির্দেশিকা",
    "Prepare a focused statement and submit it through the recruitment form.",
    "Choose a vacancy, enter a sample name and email address and write a short statement about relevant work. The form will report whether it received the submission. Use fictional details in the demonstration.", {
      downloads: [document("career-application-checklist.txt", "Download the application checklist")],
      links: [vacanciesLink, recruitmentLink],
    }),
  careers("careers-online-application", "Online application entry", "অনলাইনে চাকরির আবেদন",
    "Submit a statement for an open demonstration vacancy.",
    "Use sample information to follow the recruitment submission workflow. Choose an available vacancy and write a short statement that relates your example experience to its criteria.", {
      properties: { serviceView: "recruitment" },
      links: [vacanciesLink, pageLink("careers", "career-application-guidelines", "Application guidelines")],
    }),
  careers("recruitment-notices", "Recruitment notices", "নিয়োগ বিজ্ঞপ্তি",
    "Find the vacancy board and register of public job announcements.",
    "A recruitment notice can record a new opening, an amended requirement or a change in the selection timetable. The vacancy board identifies which sample opportunities accept submissions.", {
      links: [vacanciesLink, { label: "Read job notices", href: "/explore/notices/category/jobs" }],
    }),
  careers("career-faq", "Career FAQ", "ক্যারিয়ার সংক্রান্ত সাধারণ প্রশ্ন",
    "Answers about submitting a sample application.",
    "The demonstration form takes a vacancy selection, name, email and written statement. The confirmation appears on screen when the application is received.", {
      details: [
        { heading: "What if I submit twice?", text: "The form keeps the first submission for each address and vacancy." },
        { heading: "Can I apply to more than one role?", text: "Review the requirements and submit a separate statement for each vacancy." },
        { heading: "Which personal details are required?", text: "Use an example name and email address and keep identification numbers and private records out of your statement." },
      ],
      links: [recruitmentLink],
    }),
  careers("faculty-studio-fellow", "Faculty Studio Fellow", "ফ্যাকাল্টি স্টুডিও ফেলো",
    "A sample academic role supporting studio teaching and evaluation.",
    "The fictional Studio Fellow co-facilitates project-based teaching, studies how students use feedback and supports the design of accessible learning materials.", {
      kind: "vacancy",
      properties: { category: "Academic vacancies", vacancyState: "open" },
      details: [
        { heading: "Example responsibilities", items: ["Facilitate studio sessions and document feedback.", "Share teaching materials with the programme team.", "Report on one aspect of the learning experience."] },
        { heading: "Sample selection criteria", text: "Evidence of subject expertise, experience facilitating learning and an ability to explain how student work was assessed." },
      ],
      links: [{ label: "Apply for the Studio Fellow sample vacancy", href: recruitmentLink.href + "?vacancy=faculty-studio-fellow" }],
    }),
  careers("collections-assistant", "Collections Assistant", "সংগ্রহ সহকারী",
    "A sample professional role supporting access to learning materials.",
    "The fictional Collections Assistant checks public catalogue metadata, locates bibliography records and helps the reading desk respond to routine collection enquiries.", {
      kind: "vacancy",
      properties: { category: "Professional vacancies", vacancyState: "open" },
      details: [
        { heading: "Example responsibilities", items: ["Compare record fields with the source in hand.", "Support discovery of appropriate catalogue records.", "Keep a clear log when a change needs review."] },
        { heading: "Sample selection criteria", text: "Careful handling of records, an example of reader or customer support and confidence using a structured catalogue." },
      ],
      links: [{ label: "Apply for the Collections Assistant sample vacancy", href: recruitmentLink.href + "?vacancy=collections-assistant" }],
    }),
];

const scheduleLink = pageLink("transport", "bus-schedule", "View the bus timetable");
const routeLink = pageLink("transport", "bus-routes", "Browse bus routes");
const transportDirectory: PublicSeedItem[] = [
  transport("transport-overview", "Transport overview", "পরিবহন পরিচিতি",
    "Find the demonstration campus routes, service days and boarding points.",
    "Use the route descriptions to choose a corridor, then check the timetable for direction, passenger group and departure. All route names and times in this service are illustrative.", {
      image: "courtyard", links: [routeLink, scheduleLink, pageLink("transport", "pickup-and-drop-off", "Boarding points")],
    }),
  transport("bus-routes", "Bus routes", "বাস রুট",
    "Explore the stops in each example campus corridor.",
    "The sample routes connect a campus stop with residential and study areas. A route's boarding sequence identifies direction. Check the scheduled service before using the illustrative schedules.", {
      details: [{ heading: "Sample routes", columns: ["Route", "Inbound sequence"], rows: [
        ["North Loop", "Meadow Gate → Orchard Square → Campus Gate"],
        ["Library Shuttle", "Learning Commons → Library Court → Campus Gate"],
        ["South Connector", "Garden Junction → Riverside Walk → Campus Gate"],
      ] }],
      links: [scheduleLink],
    }),
  transport("bus-schedule", "Bus schedule", "বাসের সময়সূচি",
    "Filter published example services by route, passenger group and day.",
    "Departure times use the demonstration campus time zone (UTC+06:00). Select the service that matches your direction and check the boarding locations. Real departure times require confirmation from the transport office.", {
      properties: { serviceView: "schedule" },
      links: [routeLink, pageLink("transport", "transport-special-schedules", "Special schedules")],
      downloads: [document("sample-transport-timetable.csv", "Download the sample timetable (CSV)")],
    }),
  transport("pickup-and-drop-off", "Pickup and drop-off points", "যাত্রী ওঠানামার স্থান",
    "Find each demonstration stop and read the boarding guidance.",
    "Each stop has a paired route and direction. In a live system, consult the approved stop location and confirm whether step-free boarding or another accommodation is available in advance.", {
      details: [{ heading: "Sample boarding references", columns: ["Stop", "Find it in the sample route"], rows: [
        ["Campus Gate", "The campus interchange for all three routes"],
        ["Orchard Square", "Intermediate stop on the North Loop"],
        ["Library Court", "Intermediate stop on the Library Shuttle"],
        ["Riverside Walk", "Intermediate stop on the South Connector"],
      ] }],
      links: [scheduleLink],
    }),
  transport("faculty-transport", "Faculty transport", "শিক্ষকদের পরিবহন",
    "Find routes and the sample terms for faculty travel.",
    "Faculty services can align with the start and end of the teaching day. Filter the timetable for faculty and confirm that the direction and departure point match your journey.", {
      links: [{ label: "Filter the schedule for faculty", href: scheduleLink.href + "?audience=Faculty" }],
    }),
  transport("student-transport", "Student transport", "শিক্ষার্থীদের পরিবহন",
    "Plan a demonstration student trip to or from teaching spaces.",
    "Student timetable records list the route, travel direction and departure point. Give yourself time to reach your boarding point and check the transport notices for any sample changes.", {
      links: [{ label: "Filter the schedule for students", href: scheduleLink.href + "?audience=Students" }],
    }),
  transport("staff-transport", "Staff transport", "কর্মীদের পরিবহন",
    "Find the routes serving staff travel in the sample timetable.",
    "Staff routes can align with service desk hours and campus shifts. Choose staff in the timetable and confirm whether the service is inbound or outbound before selecting a departure.", {
      links: [{ label: "Filter the schedule for staff", href: scheduleLink.href + "?audience=Staff" }],
    }),
  transport("transport-special-schedules", "Special schedules", "বিশেষ সময়সূচি",
    "Read how events, exams and closures can affect regular travel.",
    "A special schedule identifies its operating dates, affected stops and replacement services. The sample timetable includes a special event departure in addition to term-time service.", {
      links: [{ label: "View special event departures", href: scheduleLink.href + "?day=Special%20event" }, pageLink("transport", "transport-notices", "Read transport notices")],
    }),
  transport("transport-notices", "Transport notices", "পরিবহন বিজ্ঞপ্তি",
    "Read schedule changes alongside regular timetable information.",
    "The example event service uses the Library Shuttle boarding route and runs separately from the regular term schedule. The transport office can add a closure, route diversion or replacement departure as a new public notice.", {
      links: [pageLink("transport", "transport-special-schedules", "Special schedules"), scheduleLink],
    }),
  transport("transport-contact", "Transport contact", "পরিবহন যোগাযোগ",
    "Know what information to provide when asking about a campus journey.",
    "When contacting an active transport office, include the route, preferred departure, boarding point and accessibility needs. This sample directory describes the dispatch and accessibility support roles.", {
      details: [{ heading: "Enquiry topics", items: ["Route and schedule confirmation", "Boarding point or step-free access", "Lost property from a recorded journey"] }],
      links: [{ label: "University contact directory", href: "/explore/contact" }, scheduleLink],
    }),
];

function departure(
  slug: string, route: string, audience: string, day: string, departureTime: string, from: string, to: string,
): PublicSeedItem {
  return transport(slug, route + " · " + departureTime, route + " · " + departureTime,
    from + " to " + to + " · " + day + " · " + audience,
    "Sample timetable record. The departure time uses the demonstration campus time zone (UTC+06:00).", {
      kind: "transport-departure",
      properties: { category: "Service departures", route, audience, day, departureTime, from, to },
      details: [{ heading: "Journey details", columns: ["Route", "Service days", "Departure", "Boarding point", "Destination"], rows: [
        [route, day, departureTime, from, to],
      ] }],
      links: [scheduleLink, routeLink],
    });
}

const departures = [
  departure("north-loop-inbound-0815", "North Loop", "Students", "Sunday–Thursday", "08:15", "Meadow Gate", "Campus Gate"),
  departure("north-loop-outbound-1610", "North Loop", "Students", "Sunday–Thursday", "16:10", "Campus Gate", "Meadow Gate"),
  departure("library-shuttle-inbound-0835", "Library Shuttle", "Faculty", "Sunday–Thursday", "08:35", "Learning Commons", "Campus Gate"),
  departure("library-shuttle-outbound-1730", "Library Shuttle", "Faculty", "Sunday–Thursday", "17:30", "Campus Gate", "Learning Commons"),
  departure("south-connector-inbound-0805", "South Connector", "Staff", "Sunday–Thursday", "08:05", "Garden Junction", "Campus Gate"),
  departure("south-connector-outbound-1740", "South Connector", "Staff", "Sunday–Thursday", "17:40", "Campus Gate", "Garden Junction"),
  departure("library-shuttle-event-0930", "Library Shuttle", "All riders", "Special event", "09:30", "Learning Commons", "Campus Gate"),
];

export const phase2Services: PublicSeedItem[] = [
  ...researchDirectory,
  ...publicationProfiles,
  ...libraryDirectory,
  ...catalogue,
  ...careersDirectory,
  ...transportDirectory,
  ...departures,
];
