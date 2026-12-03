"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PublicationBody } from "@/components/explore/PublicationExtras";
import { ShareLinks } from "@/components/public/ShareLinks";
import { useLanguage } from "@/components/public/Language";
import type { PublicSeedItem } from "@/content/public-seed";
import { AcademicHero, CrossNavigation, type Bilingual } from "./Chrome";
import { parseCourses, parseSections } from "./catalog";
import { Copy, CourseTable, DetailFacts, DetailLink, Section, SectionLinks } from "./RecordSections";

const programTopics = [
  ["overview", "Overview", "পরিচিতি"],
  ["eligibility", "Eligibility", "যোগ্যতা"],
  ["admission-requirements", "Admission requirements", "ভর্তির প্রয়োজনীয়তা"],
  ["program-objectives", "Program objectives", "প্রোগ্রামের উদ্দেশ্য"],
  ["learning-outcomes", "Learning outcomes", "শিখনফল"],
  ["curriculum", "Curriculum", "পাঠ্যক্রম"],
  ["course-structure", "Course structure", "কোর্স কাঠামো"],
  ["tuition", "Tuition fees", "টিউশন ফি"],
  ["scholarships", "Scholarships", "বৃত্তি"],
  ["careers", "Career opportunities", "কর্মজীবনের সুযোগ"],
  ["coordinator", "Program coordinator", "প্রোগ্রাম সমন্বয়কারী"],
] as const;

const programGuidance: Record<string, Bilingual> = {
  eligibility: ["Consult the published intake for qualifications and language requirements.", "যোগ্যতা ও ভাষার প্রয়োজনীয়তা জানতে প্রকাশিত ভর্তি তথ্য দেখুন।"],
  "admission-requirements": ["Use the admissions guide to prepare your statement and identify the information the applicant portal asks for.", "আবেদন বিবৃতি ও পোর্টালের জন্য প্রয়োজনীয় তথ্য প্রস্তুত করতে ভর্তির নির্দেশিকা দেখুন।"],
  "program-objectives": ["The department can publish the program's approved objectives and explain how the course sequence supports them.", "বিভাগ অনুমোদিত উদ্দেশ্য ও কোর্সের সাথে তার সম্পর্ক প্রকাশ করতে পারে।"],
  "learning-outcomes": ["Learning outcomes describe what students can demonstrate by completing the program. Consult the department for approved criteria.", "শিখনফলের অনুমোদিত তথ্যের জন্য বিভাগে যোগাযোগ করুন।"],
  curriculum: ["Check the department's course listings and the applicable academic calendar.", "বিভাগের কোর্স তালিকা ও প্রযোজ্য শিক্ষাপঞ্জি দেখুন।"],
  "course-structure": ["Program teams can publish compulsory, elective and practical course requirements by semester.", "প্রতি সেমিস্টারের বাধ্যতামূলক, ঐচ্ছিক ও ব্যবহারিক কোর্সের তথ্য বিভাগ প্রকাশ করতে পারে।"],
  tuition: ["Consult the admissions office for the published fee schedule for your intake.", "প্রযোজ্য ফি তালিকার জন্য ভর্তি অফিসে যোগাযোগ করুন।"],
  scholarships: ["Check the admissions information for published awards, eligibility and required evidence.", "বৃত্তির যোগ্যতা ও প্রয়োজনীয় নথির জন্য ভর্তির তথ্য দেখুন।"],
  careers: ["The department can add career pathways and examples of how graduates apply these skills.", "বিভাগ কর্মজীবনের পথ ও দক্ষতা ব্যবহারের উদাহরণ যোগ করতে পারে।"],
  coordinator: ["Contact the department for advice about preparation, course selection and assessment.", "প্রস্তুতি, কোর্স নির্বাচন ও মূল্যায়নের পরামর্শের জন্য বিভাগে যোগাযোগ করুন।"],
};

export function ProgramProfile({ item, department, coordinator }:{item: PublicSeedItem; department?: PublicSeedItem | null; coordinator?: PublicSeedItem | null}) {
  const { t } = useLanguage();
  const { meta } = item;
  const title = [item.title, meta.titleBn || item.title] as const;
  const departmentPath = department ? "/departments/" + department.slug : "/departments";
  const copy = parseSections(meta.sections);
  const courses = parseCourses(meta.courses);

  return <main id="main-content" className="ac-main">
    <AcademicHero title={title} description={[item.description, meta.descriptionBn || item.description]} image={meta.image || "/images/library.webp"}
      crumbs={[{label:["Program finder", "প্রোগ্রাম অনুসন্ধান"],href:"/programs"}, {label:title}]}>
      <Link className="au-button pine" href={"/apply?program=" + encodeURIComponent(item.slug)}>{t("Apply now", "আবেদন করুন")}<ArrowUpRight size={15} aria-hidden/></Link>
    </AcademicHero>
    <div className="au-wrap ac-detail-layout">
      <aside className="ac-sidebar">
        <SectionLinks links={programTopics} ariaLabel={["Program sections", "প্রোগ্রামের বিভাগ"]}/>
        <span className="ac-demo">{t("Editable demonstration profile", "সম্পাদনাযোগ্য নমুনা প্রোফাইল")}</span>
      </aside>
      <div>
        <Section id="overview" heading={["Overview", "পরিচিতি"]}>
          <PublicationBody body={item.body} meta={meta} fallback={["Explore the published program information.", "প্রকাশিত প্রোগ্রামের তথ্য দেখুন।"]}/>
          <DetailFacts facts={[
            {label:["Degree type", "ডিগ্রির ধরন"], value:meta.award},
            {label:["Department", "বিভাগ"], value:department?.title || meta.departmentName || meta.faculty, link:departmentPath},
            {label:["Duration", "সময়কাল"], value:meta.duration},
            {label:["Credit hours", "ক্রেডিট ঘণ্টা"], value:meta.credits},
            {label:["Study level", "শিক্ষার স্তর"], value:meta.level},
            {label:["Delivery", "শিক্ষাদানের পদ্ধতি"], value:meta.delivery},
          ]}/>
        </Section>
        {programTopics.slice(1).map(([id, label, bn]) => <Section id={id} heading={[label,bn]} key={id}>
          <Copy value={copy[id]} fallback={programGuidance[id]}/>
          {id === "curriculum" && <CourseTable courses={courses} byTerm/>}
          {id === "course-structure" && <DetailLink href={department ? departmentPath + "/semester-wise-courses" : departmentPath} label={["Department course sequence", "বিভাগের কোর্স বিন্যাস"]}/>}
          {id === "eligibility" && <DetailLink href="/explore/admissions/eligibility-criteria" label={["View admissions criteria", "ভর্তির যোগ্যতা দেখুন"]}/>}
          {id === "admission-requirements" && <DetailLink href="/explore/admissions/application-guide" label={["Application guide", "আবেদনের নির্দেশিকা"]}/>}
          {id === "tuition" && <DetailLink href="/explore/admissions/fee-structure" label={["Fee structure", "ফি কাঠামো"]}/>}
          {id === "scholarships" && <DetailLink href="/explore/admissions/scholarships-and-tuition-waivers" label={["Funding information", "অর্থায়নের তথ্য"]}/>}
          {id === "coordinator" && <DetailLink href={coordinator ? "/people/" + coordinator.slug : department ? departmentPath + "/contact" : "/explore/contact"}
            label={coordinator ? [coordinator.title, coordinator.meta.titleBn || coordinator.title] : ["Contact the academic office", "একাডেমিক অফিসে যোগাযোগ"]}/>}
        </Section>)}
        <div className="ac-share"><ShareLinks/></div>
      </div>
    </div>
    <div className="au-wrap"><CrossNavigation current="programs"/></div>
  </main>;
}

const personTopics = [
  ["profile-overview", "Profile overview", "প্রোফাইলের পরিচিতি"],
  ["qualifications", "Educational qualifications", "শিক্ষাগত যোগ্যতা"],
  ["experience", "Professional experience", "পেশাগত অভিজ্ঞতা"],
  ["research", "Research interests", "গবেষণার আগ্রহ"],
  ["teaching", "Teaching interests", "শিক্ষাদানের আগ্রহ"],
  ["publications", "Publications", "প্রকাশনা"],
  ["projects", "Projects", "প্রকল্প"],
  ["awards", "Awards", "পুরস্কার"],
  ["memberships", "Professional memberships", "পেশাগত সদস্যপদ"],
  ["scholarly-profiles", "Scholarly profiles", "গবেষক প্রোফাইল"],
  ["contact", "Contact information", "যোগাযোগের তথ্য"],
] as const;

const scholarlyProfiles = [
  ["orcid", "ORCID", ["orcid.org"]],
  ["googleScholar", "Google Scholar", ["scholar.google.com"]],
  ["researchGate", "ResearchGate", ["researchgate.net"]],
  ["scopus", "Scopus", ["scopus.com"]],
  ["webOfScience", "Web of Science", ["webofscience.com", "clarivate.com"]],
] as const;

function externalProfile(value: string | undefined, domains: readonly string[]) {
  if (!value) return;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password &&
      domains.some(domain => url.hostname === domain || url.hostname.endsWith("." + domain))) return url.toString();
  } catch { /* Treat unsupported editor input as unpublished. */ }
}

export function PersonProfile({ item, department }: { item: PublicSeedItem; department?: PublicSeedItem | null }) {
  const { t } = useLanguage();
  const { meta } = item;
  const title = [item.title, meta.titleBn || item.title] as const;
  const sections = parseSections(meta.sections);
  const topics = item.body || meta.bodyBn || meta.richText ? personTopics : personTopics.slice(1);
  const email = meta.email && /^[a-z\d.!#$%&'*+\-/=?^_{}|~]+@[a-z\d.-]+\.[a-z]+$/i.test(meta.email) ? meta.email : undefined;
  return <main id="main-content" className="ac-main">
    <AcademicHero title={title} description={[item.description, meta.descriptionBn || item.description]} image={meta.image} portrait
      crumbs={[{label:["Faculty & staff directory","শিক্ষক ও কর্মী নির্দেশিকা"],href:"/people"},{label:title}]}/>
    <div className="au-wrap ac-detail-layout">
      <aside className="ac-sidebar"><SectionLinks links={topics} ariaLabel={["Profile sections","প্রোফাইলের বিভাগ"]}/><span className="ac-demo">{t("Editable demonstration profile", "সম্পাদনাযোগ্য নমুনা প্রোফাইল")}</span></aside>
      <div>
        <DetailFacts facts={[
          {label:["Name", "নাম"],value:meta.displayName || t(...title)},
          {label:["Designation","পদবী"],value:meta.designation},
          {label:["Department","বিভাগ"],value:department?.title || meta.departmentName,link:department ? "/departments/" + department.slug : "/departments"},
        ]}/>
        {topics.map(([id, label, bn]) => <Section id={id} heading={[label,bn]} key={id}>
          {id === "profile-overview" ? <PublicationBody body={item.body} meta={meta}/> : id === "scholarly-profiles" ? <dl className="ac-identifier-list">
            {scholarlyProfiles.map(([field,name,domains]) => {
              const href = externalProfile(meta[field], domains);
              return <div key={field}><dt>{name}</dt><dd>{href
                ? <a href={href} target="_blank" rel="noopener noreferrer">{t("View profile","প্রোফাইল দেখুন")}<ArrowUpRight size={14} aria-hidden/></a>
                : t("Verified identifier pending","যাচাইকৃত আইডি অপেক্ষমান")}</dd></div>;
            })}
          </dl> : <Copy value={sections[id] || (id === "research" ? meta.researchInterests : id === "teaching" ? meta.teachingInterests : undefined)}
            fallback={["Public profile details can be supplied by the relevant academic office.", "সংশ্লিষ্ট অফিস থেকে প্রোফাইলের তথ্য প্রকাশ করা যাবে।"]}/>}
          {id === "contact" && (email ? <a className="au-text-link ac-detail-link" href={"mailto:" + encodeURIComponent(email.split("@")[0]) + "@" + email.split("@")[1]}>{email}</a>
            : <DetailLink href={department ? "/departments/" + department.slug + "/contact" : "/explore/contact"} label={["Contact the academic office","একাডেমিক অফিসে যোগাযোগ"]}/>)}
        </Section>)}
        <div className="ac-share"><ShareLinks/></div>
      </div>
    </div>
    <div className="au-wrap"><CrossNavigation current="people"/></div>
  </main>;
}
