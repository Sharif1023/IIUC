"use client";

import Link from "next/link";
import { ArrowUpRight, Download } from "lucide-react";
import type { ReactNode } from "react";
import { useLanguage } from "@/components/public/Language";
import type { AcademicCourse } from "@/content/phase2-academics";
import type { PublicSeedItem } from "@/content/public-seed";
import type { Bilingual } from "./Chrome";

export function Copy({ value, bengali, fallback }: { value?: string; bengali?: string; fallback: Bilingual }) {
  const { t, language } = useLanguage();
  const localized = language === "bn" ? bengali || value : value;
  return (localized || t(...fallback)).split(/\n\s*\n/).map((p, index) => <p key={index} lang={language === "bn" && value && !bengali ? "en" : undefined}>{p}</p>);
}

export function Section({ id, heading, children }: { id: string; heading: Bilingual; children: ReactNode }) {
  const { t } = useLanguage();
  return <section id={id} className="ac-section" aria-labelledby={id + "-heading"}>
    <h2 id={id + "-heading"}>{t(...heading)}</h2>
    {children}
  </section>;
}

export function DetailLink({ href, label }: { href: string; label: Bilingual }) {
  const { t } = useLanguage();
  return <Link className="au-text-link ac-detail-link" href={href}>{t(...label)}<ArrowUpRight size={15} aria-hidden/></Link>;
}

export function DownloadLink({ href, label }: { href: string; label: Bilingual }) {
  const { t } = useLanguage();
  return <a className="au-text-link ac-detail-link" href={href} download><Download size={15} aria-hidden/>{t(...label)}</a>;
}

export function SectionLinks({ links, ariaLabel }: { links: readonly (readonly [string, string, string])[]; ariaLabel: Bilingual }) {
  const { t } = useLanguage();
  return <nav className="ac-section-links" aria-label={t(...ariaLabel)}>
    {links.map(([id, label, bn]) => <a href={"#" + id} key={id}>{t(label,bn)}</a>)}
  </nav>;
}

export function DetailFacts({ facts }: { facts: { label: Bilingual; value?: string; link?: string }[] }) {
  const { t } = useLanguage();
  const available = facts.filter(fact => fact.value);
  return available.length > 0 ? <dl className="ac-facts">{available.map(({label, value, link}) => <div key={label[0]}>
    <dt>{t(...label)}</dt><dd>{link ? <Link href={link}>{value}</Link> : value}</dd>
  </div>)}</dl> : null;
}

export function CourseTable({ courses, byTerm = false }: { courses: AcademicCourse[]; byTerm?: boolean }) {
  const { t } = useLanguage();
  if (!courses.length) return <p>{t("Course records can be added with the approved curriculum. Consult the department for current course information.", "অনুমোদিত পাঠ্যক্রমের কোর্স তথ্যের জন্য বিভাগে যোগাযোগ করুন।")}</p>;
  return <div className="ac-table" tabIndex={0} role="region" aria-label={t("Course information", "কোর্স তথ্য")}>
    <table>
      <caption>{t("Illustrative courses", "নমুনা কোর্সসমূহ")}</caption>
      <thead><tr><th scope="col">{t("Semester", "সেমিস্টার")}</th><th scope="col">{t("Code", "কোড")}</th><th scope="col">{t("Course", "কোর্স")}</th><th scope="col">{t("Credit hours", "ক্রেডিট ঘণ্টা")}</th></tr></thead>
      <tbody>{courses.map((course, index) => <tr key={course.code + "-" + index} data-start={byTerm && courses[index - 1]?.term !== course.term}>
        <td>{course.term}</td><td>{course.code}</td><th scope="row">{course.title}</th><td>{course.credits}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}

export function Updates({ items, type }: { items: PublicSeedItem[]; type: "news" | "notice" | "event" }) {
  const { t, language } = useLanguage();
  const lists = { news: "/explore/news", notice: "/explore/notices", event: "/explore/events" };
  const visible = items.filter(item => item.kind === type);
  if (!visible.length) return <>
    <p>{t("This unit has no published updates in this category. The university directory lists institution-wide announcements.", "এই ইউনিটের এই বিভাগে কোনো প্রকাশিত হালনাগাদ নেই। বিশ্ববিদ্যালয়ের নির্দেশিকায় সব নোটিশ দেখুন।")}</p>
    <DetailLink href={lists[type]} label={["University updates", "বিশ্ববিদ্যালয়ের হালনাগাদ"]}/>
  </>;
  return <ul className="ac-item-links">{visible.map(item => <li key={item.slug}>
    <Link href={"/explore/" + item.meta.section + "/" + item.slug}>
      <span>{t(item.title, item.meta.titleBn || item.title)}</span>
      {item.meta.date && <small>{new Date(item.meta.date + "T12:00:00Z").toLocaleDateString(language === "bn" ? "bn-BD" : "en-GB", {dateStyle:"medium", timeZone:"UTC"})}</small>}
      <ArrowUpRight size={16} aria-hidden/>
    </Link>
  </li>)}</ul>;
}
