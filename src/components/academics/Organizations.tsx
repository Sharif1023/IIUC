"use client";

import Image from "next/image";
import { mediaReference } from "@/content/editorial";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { PublicationBody } from "@/components/explore/PublicationExtras";
import { ShareLinks } from "@/components/public/ShareLinks";
import { useLanguage } from "@/components/public/Language";
import type { PublicSeedItem } from "@/content/public-seed";
import type { AcademicCourse } from "@/content/phase2-academics";
import { AcademicCards, AcademicHero, CrossNavigation, type Bilingual } from "./Chrome";
import { campusImage, departmentGroups, departmentTopics, parseCourses, parseSections } from "./catalog";
import { Copy, CourseTable, DetailFacts, DetailLink, DownloadLink, Section, SectionLinks, Updates } from "./RecordSections";

const facultyTopics = [
  ["introduction", "Introduction", "পরিচিতি"],
  ["dean-profile", "Dean’s profile", "ডিনের প্রোফাইল"],
  ["dean-message", "Dean’s message", "ডিনের বার্তা"],
  ["vision-mission", "Vision and mission", "দৃষ্টিভঙ্গি ও লক্ষ্য"],
  ["departments", "Departments", "বিভাগসমূহ"],
  ["programs", "Offered programs", "প্রস্তাবিত প্রোগ্রাম"],
  ["members", "Faculty members", "অনুষদের শিক্ষকবৃন্দ"],
  ["research-activities", "Research activities", "গবেষণা কার্যক্রম"],
  ["facilities", "Laboratories and facilities", "গবেষণাগার ও সুবিধা"],
  ["achievements", "Achievements", "অর্জন"],
  ["notices", "Notices", "নোটিশ"],
  ["news", "News", "সংবাদ"],
  ["events", "Events", "অনুষ্ঠান"],
  ["gallery", "Gallery", "গ্যালারি"],
  ["contact", "Contact", "যোগাযোগ"],
] as const;

const facultyGuidance: Record<string,Bilingual> = {
  "dean-profile": ["The dean oversees curriculum planning, academic coordination and support for departments. A verified officeholder profile can be added here.", "ডিন পাঠ্যক্রম পরিকল্পনা, একাডেমিক সমন্বয় ও বিভাগীয় সহায়তা তত্ত্বাবধান করেন।"],
  "dean-message": ["Explore our fields of study and see how evidence, discussion and feedback shape the ways students learn.", "অধ্যয়নের ক্ষেত্রগুলো দেখুন এবং প্রমাণ, আলোচনা ও মতামত কীভাবে শেখায় তা জানুন।"],
  "vision-mission": ["The faculty develops disciplinary knowledge through careful use of evidence, practical work and collaboration across its departments.", "অনুষদ প্রমাণ, ব্যবহারিক কাজ ও আন্তঃবিভাগীয় সহযোগিতার মাধ্যমে জ্ঞান উন্নয়ন করে।"],
  "research-activities": ["Faculty and students can publish methods, work in progress and results through the university's research directory.", "অনুষদ ও শিক্ষার্থীরা বিশ্ববিদ্যালয়ের গবেষণা নির্দেশিকায় পদ্ধতি ও ফলাফল প্রকাশ করতে পারে।"],
  facilities: ["Visit the departments to learn which shared facilities support supervised teaching, research and project work.", "তত্ত্বাবধানে শিক্ষা ও গবেষণা সহায়ক সুবিধাগুলোর জন্য বিভাগ দেখুন।"],
  achievements: ["Published examples of student work explain what the team investigated, what it made and how it assessed the result.", "প্রকাশিত শিক্ষার্থীদের কাজে তাদের অনুসন্ধান, নির্মাণ ও ফলাফল মূল্যায়ন সম্পর্কে জানা যায়।"],
  contact: ["Use the faculty office for academic matters. For cross-faculty questions, consult the university contact directory.", "একাডেমিক বিষয়ে অনুষদ অফিসে এবং অন্যান্য বিষয়ে বিশ্ববিদ্যালয়ের যোগাযোগ নির্দেশিকায় যান।"],
};

function Gallery({ item }: { item: PublicSeedItem }) {
  const { t } = useLanguage();
  const sources = Array.from(new Set([campusImage(item.meta.image), "/images/courtyard.webp", "/images/community.webp"].filter((value): value is string => Boolean(value))));
  return <>
    <div className="ac-gallery">{sources.map((image, index) => <figure key={image}>
      <div><Image src={image} alt={image===item.meta.image?item.meta.imageAlt||"":""} unoptimized={Boolean(mediaReference(image))} fill sizes="(max-width: 580px) 80vw, 25vw"/></div>
      <figcaption>{index === 0 ? t("Academic setting", "একাডেমিক পরিবেশ") : image.includes("courtyard") ? t("Campus courtyard", "ক্যাম্পাস প্রাঙ্গণ") : t("Student spaces", "শিক্ষার্থীদের স্থান")}</figcaption>
    </figure>)}</div>
    <DetailLink href="/explore/galleries/campus-in-pictures" label={["Explore the campus gallery", "ক্যাম্পাস গ্যালারি দেখুন"]}/>
  </>;
}

export function FacultyProfile({ item, departments, programs, people, updates }: {
  item: PublicSeedItem; departments: PublicSeedItem[]; programs: PublicSeedItem[]; people: PublicSeedItem[]; updates: PublicSeedItem[];
}) {
  const { t } = useLanguage();
  const copy = parseSections(item.meta.sections);
  const title = [item.title,item.meta.titleBn || item.title] as const;
  const special: Record<string,ReactNode> = {
    introduction: <PublicationBody body={item.body} meta={item.meta} fallback={["Find programs and departments within this faculty.","এই অনুষদের প্রোগ্রাম ও বিভাগসমূহ দেখুন।"]}/>,
    departments: <AcademicCards items={departments} empty={["Find all published departments in the academic directory.", "একাডেমিক নির্দেশিকায় সব প্রকাশিত বিভাগ দেখুন।"]}/>,
    programs: <AcademicCards items={programs} empty={["This faculty has no published programs. Browse available programs in the finder.", "এই অনুষদের প্রকাশিত প্রোগ্রাম নেই। অনুসন্ধানে অন্যান্য প্রোগ্রাম দেখুন।"]}/>,
    members: <AcademicCards items={people} empty={["Published staff profiles are collected in the university directory.", "বিশ্ববিদ্যালয় নির্দেশিকায় প্রকাশিত কর্মী প্রোফাইল দেখুন।"]}/>,
    notices: <Updates items={updates} type="notice"/>,
    news: <Updates items={updates} type="news"/>,
    events: <Updates items={updates} type="event"/>,
    gallery: <Gallery item={item}/>,
  };
  const destinations: Record<string,{href: string; label:Bilingual}> = {
    departments:{href:"/departments",label:["All departments","সব বিভাগ"]},
    programs:{href:"/programs",label:["Program finder","প্রোগ্রাম অনুসন্ধান"]},
    members:{href:"/people",label:["Staff directory","কর্মী নির্দেশিকা"]},
    "research-activities":{href:"/explore/research",label:["University research","বিশ্ববিদ্যালয়ের গবেষণা"]},
    facilities:{href:"/explore/campus-life",label:["Campus facilities","ক্যাম্পাস সুবিধা"]},
    achievements:{href:"/explore/about/community-design-showcase",label:["Example student work","শিক্ষার্থীদের কাজের নমুনা"]},
    contact:{href:"/explore/contact",label:["University contacts","বিশ্ববিদ্যালয়ের যোগাযোগ"]},
  };

  return <main id="main-content" className="ac-main">
    <AcademicHero title={title} description={[item.description,item.meta.descriptionBn || item.description]}
      image={item.meta.image || "/images/campus.webp"} crumbs={[{label:["Faculties & institutes","অনুষদ ও ইনস্টিটিউট"],href:"/faculties"},{label:title}]}/>
    <div className="au-wrap ac-detail-layout">
      <aside className="ac-sidebar"><SectionLinks links={facultyTopics} ariaLabel={["Faculty sections","অনুষদ বিভাগ"]}/><span className="ac-demo">{t("Editable demonstration information","সম্পাদনাযোগ্য নমুনা তথ্য")}</span></aside>
      <div>
        {facultyTopics.map(([id,en,bn]) => <Section id={id} heading={[en,bn]} key={id}>
          {special[id] || <Copy value={copy[id]} fallback={facultyGuidance[id]}/>}
          {destinations[id] && <p><DetailLink {...destinations[id]}/></p>}
        </Section>)}
        <div className="ac-share"><ShareLinks/></div>
      </div>
    </div>
    <div className="au-wrap"><CrossNavigation current="faculties"/></div>
  </main>;
}

const dayRoutine = [
  ["Weekday 1", "Morning", "Seminar and guided discussion"],
  ["Weekday 2", "Midday", "Workshop or laboratory practice"],
  ["Weekday 3", "Afternoon", "Project review and tutorial"],
];
const examRoutine = [
  ["Assessment week · Day 1", "Morning", "Written assessment"],
  ["Assessment week · Day 2", "Midday", "Workshop or portfolio review"],
  ["Assessment week · Day 3", "Afternoon", "Project presentation"],
];
const calendar = [
  ["Week 1", "Orientation", "Review the course plan and gather readings."],
  ["Weeks 2–6", "Teaching and practice", "Attend seminars, workshops and feedback sessions."],
  ["Week 7", "Progress review", "Submit practice work and check prerequisites."],
  ["Weeks 8–11", "Projects and application", "Complete and revise independent work."],
  ["Week 12", "Assessment", "Check the relevant assessment routine."],
];

function ExampleSchedule({ heading, rows }: { heading: string; rows: string[][] }) {
  const { t } = useLanguage();
  return <div className="ac-table" role="region" tabIndex={0} aria-label={heading}>
    <table>
      <caption>{t("Illustrative schedule", "নমুনা সময়সূচি")}</caption>
      <thead><tr><th scope="col">{t("Period", "সময়কাল")}</th><th scope="col">{t("Slot", "পর্ব")}</th><th scope="col">{t("Activity", "কার্যক্রম")}</th></tr></thead>
      <tbody>{rows.map(([period,slot,activity]) => <tr key={period}><th scope="row">{period}</th><td>{slot}</td><td>{activity}</td></tr>)}</tbody>
    </table>
  </div>;
}

function CreditDistribution({ courses }: { courses: AcademicCourse[] }) {
  const { t } = useLanguage();
  const totals = new Map<string,number>();
  for (const course of courses) totals.set(course.term, (totals.get(course.term) || 0) + course.credits);
  if (!totals.size) return <p>{t("Credit hours will appear once courses are published.", "কোর্স প্রকাশিত হলে ক্রেডিট ঘণ্টা দেখানো হবে।")}</p>;
  return <DetailFacts facts={Array.from(totals, ([term, credits]) => ({ label:["Semester " + term, "সেমিস্টার " + term], value:credits + t(" listed credits"," তালিকাভুক্ত ক্রেডিট") }))}/>;
}

function DepartmentNavigation({ base, current }: {base:string;current:string}) {
  const { t } = useLanguage();
  return <nav className="ac-section-links ac-dept-links" aria-label={t("Department navigation","বিভাগ নেভিগেশন")}>
    {departmentGroups.map(group => <div key={group.title}>
      <h2>{t(group.title,group.bn)}</h2>
      {group.topics.map(([id,label,bn]) => <Link key={id} href={id === "overview" ? base : base + "/" + id} aria-current={current === id ? "page" : undefined}>{t(label,bn)}<ChevronRight size={14} aria-hidden/></Link>)}
    </div>)}
  </nav>;
}

type DepartmentProps = {
  item:PublicSeedItem; section:string; faculty?:PublicSeedItem | null; programs:PublicSeedItem[]; people:PublicSeedItem[]; updates:PublicSeedItem[];
};

export function DepartmentProfile({ item, section, faculty, programs, people, updates }: DepartmentProps) {
  const { t } = useLanguage();
  const base = "/departments/" + item.slug;
  const copy = parseSections(item.meta.sections);
  const courses = parseCourses(item.meta.courses);
  const topic = departmentTopics.find(([name]) => name === section) || departmentTopics[0];
  const title = [item.title,item.meta.titleBn || item.title] as const;
  const topicTitle = [topic[1],topic[2]] as const;
  const crumbs = [{label:["Departments","বিভাগ"] as const,href:"/departments"}];
  const isOverview = section === "overview";

  function structures() {
    switch (section) {
      case "overview":
        return <>
          <PublicationBody body={item.body} meta={item.meta} fallback={["Explore the department's teaching and research.", "বিভাগের শিক্ষা ও গবেষণা দেখুন।"]}/>
          <DetailFacts facts={[{label:["Faculty","অনুষদ"],value:faculty?.title || item.meta.faculty,link:faculty ? "/faculties/" + faculty.slug : "/faculties"}]}/>
          <div className="ac-dept-groups">
            {departmentGroups.map(group => <div key={group.title}>
              <h3>{t(group.title,group.bn)}</h3>
              <ul>{group.topics.filter(([id]) => id !== "overview").map(([id,label,bn]) => <li key={id}><Link href={base + "/" + id}>{t(label,bn)}<ArrowUpRight size={14} aria-hidden/></Link></li>)}</ul>
            </div>)}
          </div>
        </>;
      case "undergraduate":
      case "graduate": {
        const level = section === "graduate" ? "postgraduate" : "undergraduate";
        return <>
          <AcademicCards items={programs.filter(program => program.meta.level?.toLowerCase() === level)} empty={["This department has no published programs at this level. The program finder lists other available pathways.", "এই স্তরে বিভাগের প্রকাশিত প্রোগ্রাম নেই। প্রোগ্রাম অনুসন্ধানে অন্য বিকল্প দেখুন।"]}/>
          <DetailLink href={"/programs/level/" + level} label={["Browse programs at this level","এই স্তরের প্রোগ্রাম দেখুন"]}/>
        </>;
      }
      case "people":
        return <>
          <AcademicCards items={people} empty={["The people directory lists verified profiles as they become available.", "প্রোফাইল প্রকাশিত হলে কর্মী নির্দেশিকায় দেখা যাবে।"]}/>
          <DetailLink href="/people" label={["University staff directory","বিশ্ববিদ্যালয়ের কর্মী নির্দেশিকা"]}/>
        </>;
      case "curriculum":
      case "course-list":
      case "semester-wise-courses":
        return <>
          <Copy value={copy[section]} fallback={["Use the demonstration course list to understand the sequence. Each program profile gives its own study plan.", "ক্রম বোঝার জন্য নমুনা কোর্স তালিকা ব্যবহার করুন। প্রতিটি প্রোগ্রামে আলাদা পরিকল্পনা রয়েছে।"]}/>
          <CourseTable courses={courses} byTerm={section !== "course-list"}/>
        </>;
      case "credit-distribution":
        return <>
          <Copy value={copy[section]} fallback={["These totals count the sample course entries shown in this department's published course list. A program profile supplies its overall credit requirements.", "এই মোট নম্বর নমুনা কোর্স তালিকার ক্রেডিট দেখায়। মোট প্রয়োজনীয় ক্রেডিট প্রোগ্রাম প্রোফাইলে দেখুন।"]}/>
          <CreditDistribution courses={courses}/>
          <DetailLink href={base + "/semester-wise-courses"} label={["Semester-wise courses","সেমিস্টারভিত্তিক কোর্স"]}/>
        </>;
      case "class-routine":
      case "examination-routine":
      case "academic-calendar": {
        const sample = section === "academic-calendar" ? calendar : section === "class-routine" ? dayRoutine : examRoutine;
        return <>
          <Copy value={copy[section]} fallback={["The schedule shows the structure of a teaching or assessment period. It is editable sample information for a future approved calendar.", "এই সময়সূচি শিক্ষা বা মূল্যায়নের একটি নমুনা কাঠামো।"]}/>
          <ExampleSchedule heading={t(...topicTitle)} rows={sample}/>
          <DetailLink href="/explore/notices" label={["University notices","বিশ্ববিদ্যালয়ের নোটিশ"]}/>
        </>;
      }
      case "news": return <Updates items={updates} type="news"/>;
      case "notices": return <Updates items={updates} type="notice"/>;
      case "gallery": return <Gallery item={item}/>;
      default:
        return <>
          <Copy value={copy[section]} fallback={[item.description, item.meta.descriptionBn || item.description]}/>
          {section === "syllabus" && <DownloadLink href="/documents/academics/example-syllabus.txt" label={["Download the example syllabus outline (TXT)","নমুনা পাঠ পরিকল্পনা ডাউনলোড (TXT)"]}/>}
          {section === "outcomes" && <DownloadLink href="/documents/academics/outcomes-mapping.txt" label={["Download example outcomes map (TXT)","নমুনা শিখনফল ডাউনলোড (TXT)"]}/>}
          {section === "contact" && <DetailLink href="/explore/contact" label={["University contact directory","বিশ্ববিদ্যালয়ের যোগাযোগ নির্দেশিকা"]}/>}
          {section === "seminars-and-workshops" && <Updates items={updates} type="event"/>}
          {["research-groups","research-projects","research-facilities","publications"].includes(section) && <DetailLink href="/explore/research" label={["University research directory","বিশ্ববিদ্যালয়ের গবেষণা নির্দেশিকা"]}/>}
        </>;
    }
  }

  return <main id="main-content" className="ac-main">
    <AcademicHero title={isOverview ? title : topicTitle}
      description={isOverview ? [item.description,item.meta.descriptionBn || item.description] : title}
      image={item.meta.image || "/images/lab.webp"}
      crumbs={isOverview ? [...crumbs,{label:title}] : [...crumbs,{label:title,href:base},{label:topicTitle}]}/>
    <div className="au-wrap ac-detail-layout">
      <aside className="ac-sidebar ac-dept-sidebar"><DepartmentNavigation base={base} current={section}/></aside>
      <div>
        <Section id="department-content" heading={isOverview ? ["Department overview","বিভাগের পরিচিতি"] : topicTitle}>{structures()}</Section>
        <div className="ac-share"><ShareLinks/></div>
      </div>
    </div>
    <div className="au-wrap"><CrossNavigation current="departments"/></div>
  </main>;
}
