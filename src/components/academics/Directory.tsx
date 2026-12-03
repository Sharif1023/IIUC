"use client";

import Image from "next/image";
import { mediaReference } from "@/content/editorial";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Search, UserRound } from "lucide-react";
import type { PublicSeedItem } from "@/content/public-seed";
import { useLanguage } from "@/components/public/Language";
import { AcademicHero, CrossNavigation } from "./Chrome";
import { academicDirectories, academicHref, campusImage, programTracks, type AcademicDirectory, type ProgramTrack } from "./catalog";

type Field = "level" | "faculty" | "department" | "award" | "delivery" | "category";
export type DirectoryFilters = Partial<Record<Field | "q" | "sort", string>>;
type Option = {value: string; label: string};
export type FilterOptions = Partial<Record<Field, Option[]>>;

const fields: Record<Field, [string, string]> = {
  level: ["Study level", "শিক্ষার স্তর"], faculty: ["Faculty", "অনুষদ"],
  department: ["Department", "বিভাগ"], award: ["Award", "ডিগ্রি"],
  delivery: ["Delivery", "শিক্ষাদান পদ্ধতি"], category: ["Staff group", "কর্মী গোষ্ঠী"],
};

type Props = {
  directory: AcademicDirectory;
  track?: ProgramTrack;
  items: PublicSeedItem[];
  options: FilterOptions;
  filters: DirectoryFilters;
  total: number;
  page: number;
  pages: number;
  path: string;
};

export function AcademicDirectoryPage({ directory, track, items, options, filters, total, page, pages, path }: Props) {
  const { t } = useLanguage();
  const info = academicDirectories[directory];
  const title = track ? programTracks[track] : [info.title, info.bn] as const;
  function pageUrl(nextPage: number) {
    const query = new URLSearchParams(Object.entries(filters));
    if (nextPage > 1) query.set("page", String(nextPage));
    return path + (query.size ? "?" + query : "");
  }
  const filterKey = JSON.stringify(filters);

  return <main id="main-content" className="ac-main">
    <AcademicHero title={title} description={[info.description, "বিষয়, বিভাগ ও আগ্রহ অনুযায়ী প্রকাশিত তথ্য খুঁজুন।"]} image={info.image}
      crumbs={track ? [{ label: [info.title, info.bn], href: "/programs" }, { label: title }] : [{ label: title }]}/>
    <div className="au-wrap ac-directory-body">
      <CrossNavigation current={directory}/>
      {directory === "programs" && <nav className="ac-track-nav" aria-label={t("Program categories", "প্রোগ্রাম বিভাগ")}>
        <Link href="/programs" aria-current={!track ? "page" : undefined}>{t("All programs", "সব প্রোগ্রাম")}</Link>
        {Object.entries(programTracks).map(([key, label]) => <Link key={key} href={"/programs/level/" + key} aria-current={track === key ? "page" : undefined}>{t(label[0],label[1])}</Link>)}
      </nav>}
      <form action={path} method="get" className="ac-filter" key={filterKey}>
        <label className="ac-query">
          <span>{directory === "people" ? t("Name, designation or interest", "নাম, পদবী বা আগ্রহ") : t("Search by keyword", "শব্দ দিয়ে অনুসন্ধান")}</span>
          <span className="ac-search-input"><Search size={18} aria-hidden/><input type="search" name="q" defaultValue={filters.q || ""}/></span>
        </label>
        {(Object.entries(options) as [Field, Option[]][]).map(([name, values]) => values.length > 0 && <label key={name}>
          <span>{t(...fields[name])}</span>
          <select name={name} aria-label={t(...fields[name])} defaultValue={filters[name] || ""}>
            <option value="">{t("Any", "সব")}</option>
            {filters[name] && !values.some(option => option.value === filters[name]) && <option value={filters[name]}>{filters[name]}</option>}
            {values.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>)}
        {directory === "programs" && <label><span>{t("Sort by", "সাজান")}</span><select name="sort" aria-label={t("Sort by", "সাজান")} defaultValue={filters.sort || ""}>
          <option value="">{t("Program name", "প্রোগ্রামের নাম")}</option>
          <option value="duration">{t("Shortest duration", "কম সময়কাল")}</option>
          <option value="credits">{t("Fewest credit hours", "কম ক্রেডিট")}</option>
        </select></label>}
        <div className="ac-filter-actions">
          <button className="au-button pine" type="submit">{t("Show results", "ফলাফল দেখুন")}<ArrowRight size={16} aria-hidden/></button>
          {Object.keys(filters).length > 0 && <Link className="au-text-link" href={path}>{t("Clear filters", "ফিল্টার মুছুন")}</Link>}
        </div>
      </form>
      <div className="ac-results-head">
        <h2>{directory === "programs" ? t("Published programs", "প্রকাশিত প্রোগ্রাম") : t("Directory results", "নির্দেশিকার ফলাফল")}</h2>
        <p role="status">{new Intl.NumberFormat(t("en-GB","bn-BD")).format(total)} {t(total === 1 ? "result" : "results", "টি ফলাফল")}</p>
      </div>
      {items.length === 0
        ? <div className="ac-empty"><p>{t("No published entries match your filters.", "আপনার ফিল্টারের সাথে কোনো প্রকাশিত তথ্য মেলে না।")}</p><Link className="au-text-link" href={path}>{t("Show all in this directory", "সব তথ্য দেখুন")}</Link></div>
        : <div className={directory === "people" ? "ac-results ac-people" : "ac-results"}>
          {items.map(item => {
            const title = t(item.title, item.meta.titleBn || item.title);
            const img = campusImage(item.meta.image);
            const facts = directory === "programs"
              ? [item.meta.award, item.meta.level, item.meta.duration, item.meta.credits && item.meta.credits + t(" credits", " ক্রেডিট"), item.meta.delivery]
              : [item.meta.faculty, item.meta.designation];
            return <Link className="ac-result" key={item.slug} href={academicHref(item)}>
              {directory === "people" && <div className="ac-result-image">{img ? <Image src={img} unoptimized={Boolean(mediaReference(img))} fill sizes="105px" alt=""/> : <UserRound size={26} aria-hidden/>}</div>}
              <div>
                <h3>{title}</h3>
                <p>{t(item.description, item.meta.descriptionBn || item.description)}</p>
                {facts.filter(Boolean).length > 0 && <ul>{facts.filter(Boolean).map((fact, index) => <li key={index}>{fact}</li>)}</ul>}
              </div>
              <ArrowUpRight size={20} aria-hidden className="ac-result-arrow"/>
            </Link>;
          })}
        </div>}
      {pages > 1 && <nav className="ac-pagination" aria-label={t("Directory pages", "নির্দেশিকার পৃষ্ঠা")}>
        {page > 1 && <Link href={pageUrl(page - 1)}>{t("Previous", "পূর্ববর্তী")}</Link>}
        <span>{t("Page", "পৃষ্ঠা")} {page} / {pages}</span>
        {page < pages && <Link href={pageUrl(page + 1)}>{t("Next", "পরবর্তী")}</Link>}
      </nav>}
    </div>
  </main>;
}
