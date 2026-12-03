import type { PublicSeedItem } from "./public-seed";

type Meta = PublicSeedItem["meta"];
type SectionCopy = Record<string, string>;
export type AcademicCourse = { term: string; code: string; title: string; credits: number };

function entry(slug: string, kind: string, title: string, titleBn: string, description: string, body: string, meta: Meta = {}): PublicSeedItem {
  return { slug, kind, title, description, body, meta: { section: "academics", titleBn, ...meta } };
}

function exampleCourses(prefix: string, groups: string[][]): AcademicCourse[] {
  return groups.flatMap((courses, term) => courses.map((title, position) => ({
    term: String(term + 1), code: prefix + (term + 1) + "0" + (position + 1), title, credits: 3,
  })));
}

type DepartmentSeed = {
  slug: string;
  title: string;
  titleBn: string;
  facultySlug: string;
  faculty: string;
  description: string;
  approach: string;
  facilities: string;
  project: string;
  club: string;
  courses: AcademicCourse[];
};

const departments: DepartmentSeed[] = [
  {
    slug: "computing", title: "Department of Computer Science", titleBn: "কম্পিউটার বিজ্ঞান বিভাগ",
    facultySlug: "engineering-and-technology", faculty: "Engineering & Technology",
    description: "Study how software systems are designed, tested and maintained.",
    approach: "Students write and review practical software, reason about data and document the trade-offs in a technical decision.",
    facilities: "The demonstration describes a programming studio, a shared computing lab and test environments for project work.",
    project: "A sample team compares two approaches to making a campus information page easier to navigate with a keyboard.",
    club: "A coding circle practices small projects, peer code review and designing accessible university tools.",
    courses: exampleCourses("CS", [
      ["Programming Fundamentals", "Discrete Mathematics", "Computing Studio"],
      ["Data Structures", "Computer Organization", "Probability for Computing"],
      ["Algorithms", "Database Systems", "Human–Computer Interaction"],
      ["Operating Systems", "Computer Networks", "Software Engineering"],
      ["Information Systems", "Applied Machine Learning", "Project Methods"],
      ["Computer Security Principles", "Research Methods", "Independent Project"],
      ["Distributed Systems", "Software Quality", "Project Studio"],
      ["Capstone Project", "Technology and Society", "Systems Seminar"],
    ]),
  },
  {
    slug: "management-studies", title: "Department of Management Studies", titleBn: "ব্যবস্থাপনা অধ্যয়ন বিভাগ",
    facultySlug: "business", faculty: "Business",
    description: "Apply organizational theory to decisions about people, resources and work.",
    approach: "Students weigh alternatives in case discussions, interpret evidence from operations and explain their plans in team presentations.",
    facilities: "The case seminar room supports group work, facilitated discussion and presentations.",
    project: "A demonstration project compares approaches to planning a small campus service around demand, budgets and staffing.",
    club: "The enterprise circle runs case discussions and invites students to test ideas for a campus service.",
    courses: exampleCourses("MGT", [
      ["Organizations and Management", "Business Communication", "Accounting Principles"],
      ["Economics for Organizations", "Business Mathematics", "Marketing Foundations"],
      ["Operations Management", "Organizational Behavior", "Research Methods"],
      ["Strategy", "Responsible Management", "Business Project"],
    ]),
  },
  {
    slug: "english-studies", title: "Department of English", titleBn: "ইংরেজি বিভাগ",
    facultySlug: "arts-and-humanities", faculty: "Arts & Humanities",
    description: "Read literature across genres and cultures while developing your writing.",
    approach: "Students compare interpretations, build claims from passages and revise essays in response to specific feedback.",
    facilities: "Seminar rooms, the reading room and a sample digital humanities workspace support collaborative close reading.",
    project: "A digital annotation exercise examines how the same image is interpreted across translations.",
    club: "The reading circle organizes poetry readings, peer writing sessions and discussion of work in translation.",
    courses: exampleCourses("ENG", [
      ["Introduction to Literature", "Academic Writing", "Close Reading"],
      ["Poetry and Poetics", "Drama", "World Literatures"],
      ["Fiction", "Literary Theory", "Translation Studies"],
      ["Comparative Seminar", "Research Methods", "Independent Essay"],
    ]),
  },
  {
    slug: "environmental-studies", title: "Department of Environmental Science", titleBn: "পরিবেশ বিজ্ঞান বিভাগ",
    facultySlug: "natural-sciences", faculty: "Science",
    description: "Investigate the relationships between living systems, climate and communities.",
    approach: "Students design observations, record field notes and explain how uncertainty affects interpretation.",
    facilities: "The sample program uses an environmental analysis studio and supervised campus field sites.",
    project: "A sample field team tests whether shade and surface materials explain temperature patterns around the courtyard.",
    club: "The environmental field group organizes observations of campus plants and discussions of field methods.",
    courses: exampleCourses("ENV", [
      ["Ecology", "Environmental Chemistry", "Field Observation"],
      ["Climate Systems", "Scientific Communication", "Quantitative Methods"],
      ["Environmental Monitoring", "Geographic Information Systems", "Field Methods"],
      ["Conservation", "Environmental Assessment", "Independent Field Project"],
    ]),
  },
  {
    slug: "law", title: "Department of Law", titleBn: "আইন বিভাগ",
    facultySlug: "faculty-law", faculty: "Law",
    description: "Practice legal reading, structured reasoning and respectful argument.",
    approach: "The sample curriculum pairs assigned readings with legal writing, evidence-based debate and a moot exercise.",
    facilities: "A model moot room provides space to practice argument and respond to questions.",
    project: "An exercise compares how the wording of a university policy affects readers' understanding of an appeal procedure.",
    club: "The moot and debate society practices timed argument and offers feedback on persuasive writing.",
    courses: exampleCourses("LAW", [
      ["Legal Methods", "Legal Writing", "Introduction to Public Law"],
      ["Contract Principles", "Legal Research", "Mock Hearing"],
    ]),
  },
  {
    slug: "islamic-studies", title: "Department of Islamic Studies", titleBn: "ইসলামিক স্টাডিজ বিভাগ",
    facultySlug: "faculty-shariah-and-islamic-studies", faculty: "Shariah & Islamic Studies",
    description: "Explore Islamic thought, history, ethics and textual traditions.",
    approach: "Students read translated sources with attention to context, compare arguments and explain their interpretations in writing.",
    facilities: "Seminar rooms and guided library sessions support textual study and source evaluation.",
    project: "A sample seminar compares approaches to documenting the historical context of a translated passage.",
    club: "The seminar circle offers discussion of selected readings and practice giving short academic presentations.",
    courses: exampleCourses("ISL", [
      ["Foundations of Islamic Studies", "Academic Reading", "Research Foundations"],
      ["Ethical Traditions", "History of Islamic Thought", "Textual Analysis"],
    ]),
  },
  {
    slug: "languages", title: "Centre for Language Learning", titleBn: "ভাষা শিক্ষা কেন্দ্র",
    facultySlug: "institute-for-continuing-education", faculty: "Continuing Education",
    description: "Build confidence communicating in academic and professional settings.",
    approach: "Learners practice listening, description, interviewing and writing through tasks they can repeat and improve.",
    facilities: "Language workshops use small-group tables and playback equipment for listening exercises.",
    project: "Learners compare ways of organizing a short orientation for a visitor who is new to campus.",
    club: "A conversation exchange lets learners practice questions, explanations and feedback with peers.",
    courses: exampleCourses("LAN", [
      ["Reading and Listening", "Explanations and Presentations", "Academic Writing"],
      ["Intercultural Communication", "Language Portfolio", "Conversation Practice"],
    ]),
  },
];

function makeDepartment(department: DepartmentSeed) {
  const { slug, title, titleBn, description, facultySlug, faculty, approach, facilities, project, club, courses } = department;
  const sections: SectionCopy = {
    "chairmans-message": "Welcome to the department. Ask clear questions, share work as it develops and use feedback to decide what to do next. " + approach,
    "vision-and-mission": approach + " The department supports this approach through guided practice, careful use of sources and accessible feedback.",
    "program-objectives": approach,
    outcomes: "Program educational objectives describe how graduates use their learning after study. Program learning outcomes describe abilities demonstrated by graduation. Course learning outcomes are assessed in individual courses. Read the example alignment before drafting an assessment.",
    syllabus: "Use the course title, preparation, reading and assessment sequence to build a syllabus. An example course is " + courses[0].title + ".",
    "academic-regulations": "Use the published program requirements for progression, assessment, attendance and appeals. This demonstration supplies a checklist for confirming the version and effective date with Academic Affairs before relying on a rule.",
    laboratories: facilities,
    "research-facilities": facilities + " Staff can describe access, induction and supervision requirements for each space.",
    "research-groups": "A methods reading group compares sources and invites feedback on a reproducible research task. " + project,
    "research-projects": project,
    publications: project + " A publishable report would record the question, describe the method, document limitations and explain how to reuse the work.",
    "student-clubs": club,
    "student-achievements": "The department demonstration highlights documented student work. " + project,
    "seminars-and-workshops": "In a sample seminar, students present a question, a first attempt and the specific feedback they need. " + club,
    contact: "Contact the department office for guidance on course information and the faculty office for escalation. Use the university directory to find publication and admissions contacts.",
  };
  return entry(slug, "department", title, titleBn, description, approach, {
    facultySlug, faculty, category: "Departments",
    sections: JSON.stringify(sections), courses: JSON.stringify(courses),
    image: facultySlug === "engineering-and-technology" || slug === "environmental-studies" ? "/images/lab.webp" : "/images/library.webp",
  });
}

function makeFaculty(slug: string, title: string, titleBn: string, description: string, practice: string, image: string) {
  const sections: SectionCopy = {
    "dean-profile": "The dean leads academic planning, supports department chairs and oversees the faculty's published curriculum. An officeholder profile can be added once approved information and a portrait are available.",
    "dean-message": "Welcome to the faculty. Explore how our disciplines approach evidence, practice and collaboration. " + practice,
    "vision-mission": practice + " The faculty supports this work through course design, shared study spaces and feedback across programs.",
    "research-activities": "The faculty's sample research workshops help students frame questions, choose appropriate methods and share findings. " + practice,
    facilities: image === "/images/lab.webp" ? "The illustrative laboratories and studios support supervised projects, demonstrations and hands-on practice." : "Reading rooms and collaborative teaching spaces allow groups to compare sources, rehearse presentations and revise work.",
    achievements: "The sample student showcase explains how observations and reflection can improve a project. Add verified honors or awards in the faculty's published profile.",
    contact: "Begin with the faculty office for teaching and academic matters. Consult the university contact directory for cross-faculty services and admissions support.",
  };
  return entry(slug, "faculty", title, titleBn, description, practice, {
    image, category: "Faculties", sections: JSON.stringify(sections),
  });
}

function makePerson(slug: string, title: string, titleBn: string, designation: string, department: DepartmentSeed, image: string, interests: string, teaching: string) {
  const sections: SectionCopy = {
    qualifications: "Editable example qualifications in " + interests + ". Institution names and verification dates can be supplied with an approved profile.",
    experience: "This sample teaching role includes seminars, assessment feedback and supervision of student projects.",
    research: interests,
    teaching,
    publications: "A sample publication description can record the title, venue, year and a persistent identifier for a finished work.",
    projects: department.project,
    awards: "Verified honors can be added with their award body and year.",
    memberships: "Approved professional society memberships can be listed with the public membership level.",
    contact: "For teaching and research questions, use the department's contact information. Personal details are published with permission.",
  };
  return entry(slug, "person", title, titleBn, designation + " · " + department.title, "An editable demonstration profile for the faculty and staff directory.", {
    facultySlug: department.facultySlug, faculty: department.faculty, department: department.slug,
    departmentName: department.title, designation, category: designation.includes("Officer") ? "Professional staff" : "Academic staff",
    researchInterests: interests, teachingInterests: teaching, image, sections: JSON.stringify(sections),
  });
}

type ProgramSeed = {
  slug: string;
  title: string;
  titleBn?: string;
  department: DepartmentSeed;
  level: string;
  award: string;
  duration: string;
  credits: string;
  category: string;
  description: string;
  delivery?: string;
  coordinator?: string;
};

const [computing, management, english, environmental, law, islamic, languages] = departments;
const existingPrograms: ProgramSeed[] = [
  { slug: "computer-science", title: "Computer Science", department: computing, level: "Undergraduate", award: "BSc", duration: "4 years", credits: "120", category: "undergraduate", description: "Explore software, intelligent systems and the principles behind computing.", coordinator: "demo-computing-lecturer" },
  { slug: "business-administration", title: "Business Administration", department: management, level: "Undergraduate", award: "BBA", duration: "4 years", credits: "120", category: "undergraduate", description: "Discover how people, markets and organizations make decisions.", coordinator: "demo-management-lecturer" },
  { slug: "english-literature", title: "English Literature", department: english, level: "Undergraduate", award: "BA", duration: "4 years", credits: "120", category: "undergraduate", description: "Read across cultures and develop your own critical voice.", coordinator: "demo-english-lecturer" },
  { slug: "environmental-science", title: "Environmental Science", department: environmental, level: "Undergraduate", award: "BSc", duration: "4 years", credits: "120", category: "undergraduate", description: "Study the relationship between living systems, climate and communities.", coordinator: "demo-environmental-lecturer" },
  { slug: "data-science", title: "Data Science", department: computing, level: "Postgraduate", award: "MSc", duration: "2 years", credits: "36", category: "masters", description: "Turn data into questions, models and decisions through applied study.", coordinator: "demo-computing-lecturer" },
  { slug: "management", title: "Management", department: management, level: "Postgraduate", award: "MBA", duration: "2 years", credits: "48", category: "mba", description: "Examine strategy, leadership and organizational change.", coordinator: "demo-management-lecturer" },
];

const newPrograms: ProgramSeed[] = [
  { slug: "legal-studies", title: "Legal Studies", titleBn: "আইন অধ্যয়ন", department: law, level: "Undergraduate", award: "LLB", duration: "4 years", credits: "120", category: "undergraduate", description: "Develop structured legal reasoning and writing through cases and moot exercises." },
  { slug: "islamic-thought", title: "Islamic Thought and Society", titleBn: "ইসলামি চিন্তা ও সমাজ", department: islamic, level: "Undergraduate", award: "BA", duration: "4 years", credits: "120", category: "undergraduate", description: "Read and discuss Islamic intellectual traditions in their historical settings." },
  { slug: "diploma-in-applied-computing", title: "Applied Computing", titleBn: "ফলিত কম্পিউটিং", department: computing, level: "Diploma", award: "Diploma", duration: "1 year", credits: "24", category: "diploma", description: "Learn to build small software tools for practical tasks." },
  { slug: "certificate-in-academic-writing", title: "Academic Writing", titleBn: "একাডেমিক লেখালেখি", department: languages, level: "Certificate", award: "Certificate", duration: "1 term", credits: "9", category: "certificate", description: "Develop a short portfolio of academic explanations and source-based arguments.", delivery: "Blended" },
  { slug: "bangla-for-beginners", title: "Bangla for Beginners", titleBn: "নতুনদের জন্য বাংলা", department: languages, level: "Language course", award: "Short course", duration: "1 term", credits: "6", category: "language", description: "Practice everyday listening and speaking while learning to read simple Bangla.", delivery: "Blended" },
  { slug: "international-study-pathway", title: "International Study Pathway", titleBn: "আন্তর্জাতিক অধ্যয়নের প্রস্তুতি", department: languages, level: "International", award: "Pathway certificate", duration: "1 term", credits: "12", category: "international", description: "Prepare for cross-cultural study through academic communication and orientation.", delivery: "Blended" },
];

function programCourses(program: ProgramSeed): AcademicCourse[] {
  if (program.category === "masters") return exampleCourses("DS", [
    ["Statistical Inference", "Data Engineering", "Reproducible Analysis"],
    ["Responsible Model Evaluation", "Advanced Data Studio", "Research Design"],
    ["Applied Modelling", "Methods Seminar", "Independent Project"],
  ]);
  if (program.category === "mba") return exampleCourses("MBA", [
    ["Organizational Leadership", "Managerial Finance", "Research for Managers"],
    ["Strategy and Change", "Operations Decisions", "Marketing Analysis"],
    ["Responsible Management", "Commercial Planning", "Management Project"],
  ]);
  if (program.category === "diploma") return exampleCourses("DCP", [
    ["Computing Fundamentals", "Web Technologies", "Relational Data", "Collaborative Studio"],
    ["Applied Programming", "Interface Design", "Software Testing", "Independent Computing Project"],
  ]);
  if (program.category === "language") return exampleCourses("BNG", [["Spoken Bangla", "Foundations of Bangla Reading"]]);
  if (["certificate", "language", "international"].includes(program.category)) {
    return program.department.courses.filter(course => course.term === "1");
  }
  return program.department.courses;
}

function makeProgram(program: ProgramSeed, companion = false): PublicSeedItem {
  const sections: SectionCopy = {
    eligibility: program.level === "Postgraduate"
      ? "The demonstration assumes an undergraduate qualification in a relevant field. Check the published intake for its academic and language criteria."
      : "Review the published intake for the academic preparation and language evidence it requests. Its eligibility criteria govern the application.",
    "admission-requirements": "Select the program and prepare the personal statement requested in the demo application. A future institutional intake can specify academic transcripts, identity verification and further selection steps.",
    "program-objectives": program.department.approach,
    "learning-outcomes": "After study, explain foundational concepts, apply methods to a practical question, evaluate evidence and report the findings. The curriculum describes the course sequence used to practice those outcomes.",
    curriculum: "The course list below illustrates a study pathway. Credits and term placements are editable sample values.",
    "course-structure": "Read the semester labels as a suggested progression. Confirm the active academic calendar and any prerequisite before enrolling.",
    tuition: "Fees are published by intake. The demonstration has no chargeable fee. Read the fee structure page for the fields used in a verified schedule.",
    scholarships: "The admissions funding guide describes awards and tuition waivers and the evidence applicants can prepare when an award is announced.",
    careers: "Build a portfolio that shows how you analyze questions and communicate decisions. " + program.department.approach,
    coordinator: "Contact the department office for program guidance. The program coordinator can advise on course sequence, assessment and preparation.",
  };
  return entry(
    companion ? "details-" + program.slug : program.slug,
    companion ? "program-details" : "program",
    companion ? program.title + " program details" : program.title,
    companion ? "" : program.titleBn || "",
    program.description, program.department.approach, {
      programSlug: program.slug, department: program.department.slug, departmentName: program.department.title,
      facultySlug: program.department.facultySlug, faculty: program.department.faculty, level: program.level,
      award: program.award, duration: program.duration, credits: program.credits, track: program.category,
      category: companion ? "Program details" : program.level, delivery: program.delivery || "On campus",
      coordinator: program.coordinator || "", sections: JSON.stringify(sections),
      courses: JSON.stringify(programCourses(program)), image: program.department.facultySlug === "engineering-and-technology" ? "/images/lab.webp" : "/images/library.webp",
    },
  );
}

export const phase2Academics: PublicSeedItem[] = [
  makeFaculty("faculty-law", "Faculty of Law", "আইন অনুষদ", "Discover the principles and practice of legal reasoning.", "We use close reading, mock hearings and public problem-solving to practice reasoned argument.", "/images/library.webp"),
  makeFaculty("faculty-shariah-and-islamic-studies", "Faculty of Shariah & Islamic Studies", "শরিয়াহ ও ইসলামিক স্টাডিজ অনুষদ", "Explore Islamic intellectual, ethical and scholarly traditions.", "Our sample teaching brings careful reading, discussion and contextual analysis together.", "/images/library.webp"),
  makeFaculty("institute-for-continuing-education", "Institute for Continuing Education", "অব্যাহত শিক্ষা ইনস্টিটিউট", "Build skills for further study, language learning and professional practice.", "Short courses give learners repeated practice and actionable feedback on real communication tasks.", "/images/community.webp"),
  ...departments.map(makeDepartment),
  makePerson("demo-computing-lecturer", "Computing lecturer", "কম্পিউটিং প্রভাষক", "Sample Lecturer", computing, "/images/academic-computing.webp", "Accessible computing, software engineering and information systems", "Programming fundamentals, interface design and software testing"),
  makePerson("demo-management-lecturer", "Management lecturer", "ব্যবস্থাপনা প্রভাষক", "Sample Lecturer", management, "/images/academic-management.webp", "Organizational change and operations research", "Management principles and business strategy"),
  makePerson("demo-environmental-lecturer", "Environmental science lecturer", "পরিবেশ বিজ্ঞান প্রভাষক", "Sample Lecturer", environmental, "/images/academic-environmental.webp", "Environmental monitoring and urban ecology", "Field methods, ecology and scientific communication"),
  makePerson("demo-english-lecturer", "English lecturer", "ইংরেজি প্রভাষক", "Sample Lecturer", english, "/images/academic-english.webp", "Close reading, literary translation and academic writing", "Comparative literatures, poetry and composition"),
  makePerson("demo-academic-officer", "Academic support officer", "একাডেমিক সহায়তা কর্মকর্তা", "Sample Academic Officer", languages, "", "Learning support and inclusive academic communications", "Academic orientation and writing support"),
  ...existingPrograms.map(program => makeProgram(program, true)),
  ...newPrograms.map(program => makeProgram(program)),
];
