"use client";
import Link from "next/link";
import { ArrowRight, CalendarDays, Download, Search } from "lucide-react";
import { useLanguage } from "@/components/public/Language";
import { archiveFilterKey, categoriesFor, classification, isCalendarDate, type ArchiveSection } from "@/content/public-archives";
import type { PublicSeedItem } from "@/content/public-seed";
import { SectionHero, formatPublicationDate } from "./Directory";
import "./archive.css";

export type ArchiveQuery = Record<string, string | string[] | undefined>;
const pageSize = 6;
function queryText(value: ArchiveQuery[string]) {
  return typeof value === "string" ? value.trim().slice(0, 160) : "";
}

export function PublicationArchive({ section, category, items, query, today }: {
  section: ArchiveSection;
  category?: string;
  items: PublicSeedItem[];
  query: ArchiveQuery;
  today: string;
}) {
  const { t, language } = useLanguage();
  const categories = categoriesFor(section);
  const base = "/explore/" + section;
  const current = category ? base + "/category/" + category : base;
  const q = queryText(query.q);
  const type = archiveFilterKey(section,queryText(query.category));
  const fromInput = queryText(query.from);
  const toInput = queryText(query.to);
  const from = isCalendarDate(fromInput) ? fromInput : "";
  const to = isCalendarDate(toInput) ? toInput : "";
  const invalidDate = Boolean((fromInput && !from) || (toInput && !to));
  const archiveYear = /^\d{4}$/.test(queryText(query.year)) ? queryText(query.year) : "";
  const inverted = Boolean(from && to && from > to);
  const years = [...new Set(items.map(item => item.meta.date?.slice(0, 4)).filter(year => year && /^\d{4}$/.test(year)))].sort().reverse();
  function inCategory(item: PublicSeedItem, key?: string) {
    const date = item.meta.date;
    if (!key) return true;
    if (key === "archive") return Boolean(date && date < today);
    if (section === "events" && key === "past") return Boolean(date && date < today);
    if (section === "events" && key === "upcoming") return Boolean(date && date >= today);
    return classification(section, item.meta) === key || item.meta.category?.toLowerCase() === key;
  }

  const normalized = q.toLocaleLowerCase();
  const visible = items.filter(item => {
    const date = item.meta.date || "";
    const searchable = [item.title, item.meta.titleBn, item.description, item.meta.descriptionBn, item.body, item.meta.category, item.meta.location];
    return !invalidDate && !inverted && inCategory(item, category) && inCategory(item, type) &&
      (!from || (date && date >= from)) && (!to || (date && date <= to)) &&
      (!archiveYear || date.startsWith(archiveYear + "-")) &&
      (!normalized || searchable.some(value => value?.toLocaleLowerCase().includes(normalized)));
  });
  const upcomingOrder = section === "events" && (category || type) === "upcoming";
  visible.sort((a, b) => {
    const byDate = (b.meta.date || "").localeCompare(a.meta.date || "");
    return (upcomingOrder ? -byDate : byDate) || a.title.localeCompare(b.title);
  });
  const pageCount = Math.max(1, Math.ceil(visible.length / pageSize));
  const requestedPage = Number(queryText(query.page));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? Math.min(pageCount, requestedPage) : 1;
  const entries = visible.slice((page - 1) * pageSize, page * pageSize);
  function pageUrl(next: number) {
    const params = new URLSearchParams();
    Object.entries({ q, category:type, from, to, year:archiveYear, page:next === 1 ? "" : String(next) }).forEach(([key,value]) => {
      if (value) params.set(key,value);
    });
    return current + (params.size ? "?" + params.toString() : "");
  }

  return <main id="main-content" className="ex-main">
    <SectionHero section={section} heading={category ? categories[category] : undefined}/>
    <div className="ex-width ex-section">
      <nav className="archive-tabs" aria-label={t("Publication categories","প্রকাশনার বিভাগ")}>
        <Link href={base} aria-current={category ? undefined : "page"}>{t("All entries","সব প্রকাশনা")}</Link>
        {Object.entries(categories).map(([slug,label]) =>
          <Link key={slug} href={base+"/category/"+slug} aria-current={category === slug ? "page" : undefined}>{t(...label)}</Link>)}
      </nav>
      <form key={current + JSON.stringify(query)} action={current} method="get" className="archive-filters">
        <label><span>{t("Search publications","প্রকাশনা খুঁজুন")}</span><div className="ex-search"><Search size={16}/><input name="q" type="search" defaultValue={q} maxLength={160}/></div></label>
        {!category || category === "archive" ? <label><span>{t("Category","বিভাগ")}</span>
          <select name="category" defaultValue={type}><option value="">{t("All categories","সব বিভাগ")}</option>
            {type && !Object.hasOwn(categories,type) && <option value={type}>{queryText(query.category)}</option>}
            {Object.entries(categories).filter(([slug])=>slug !== "archive").map(([slug,label])=><option key={slug} value={slug}>{t(...label)}</option>)}
          </select></label> : null}
        <label><span>{t("From date","শুরুর তারিখ")}</span><input type="date" name="from" defaultValue={from}/></label>
        <label><span>{t("To date","শেষ তারিখ")}</span><input type="date" name="to" defaultValue={to}/></label>
        <label><span>{t("Year","বছর")}</span><select name="year" defaultValue={archiveYear}>
          <option value="">{t("All years","সব বছর")}</option>{years.map(year=><option key={year}>{year}</option>)}
        </select></label>
        <button className="ex-btn" type="submit">{t("Apply filters","ফিল্টার প্রয়োগ করুন")}</button>
        {(q || type || fromInput || toInput || archiveYear) && <Link className="ex-text-btn" href={current}>{t("Clear filters","ফিল্টার মুছুন")}</Link>}
      </form>
      {invalidDate && <p className="ex-error" role="alert">{t("Enter valid calendar dates to apply the filters.","ফিল্টার প্রয়োগ করতে সঠিক তারিখ দিন।")}</p>}
      {inverted && <p className="ex-error" role="alert">{t("Choose an end date on or after the start date.","শেষ তারিখটি শুরুর তারিখের সমান বা পরের হতে হবে।")}</p>}
      <div className="ex-directory-head"><h2>{t("Publications","প্রকাশনা")}</h2><span>{visible.length.toLocaleString(language)} {t(visible.length === 1 ? "result" : "results","টি ফলাফল")}</span></div>
      {entries.length ? <ul className="archive-entries">{entries.map(item=>{
        const label = categories[classification(section,item.meta)];
        return <li key={item.slug}>
          <Link className="ex-row" href={base+"/"+item.slug}>
            <div><div className="ex-meta">{label ? t(...label) : item.meta.category}
              {item.meta.date && <><CalendarDays size={15}/>{formatPublicationDate(item.meta.date,language)}</>}
            </div><h3>{t(item.title,item.meta.titleBn || item.title)}</h3>
            <p>{t(item.description,item.meta.descriptionBn || item.description)}</p></div>
            <ArrowRight aria-hidden size={22}/>
          </Link>
          {item.meta.attachment === "true" && <a className="archive-download" href={"/api/content/"+item.slug+"/document"} download>
            <Download size={16}/>{t("Download publication","প্রকাশনা ডাউনলোড করুন")}
          </a>}
        </li>;
      })}</ul> : <div className="ex-empty"><CalendarDays size={24}/><h3>{t("No publications match these filters","এই ফিল্টারে কোনো প্রকাশনা নেই")}</h3>
        <Link className="ex-text-btn" href={base}>{t("See all publications","সমস্ত প্রকাশনা দেখুন")}</Link></div>}
      {pageCount > 1 && <nav className="archive-pagination" aria-label={t("Publication pages","প্রকাশনার পৃষ্ঠা")}>
        {page > 1 && <Link href={pageUrl(page-1)} rel="prev">{t("Previous","আগের পৃষ্ঠা")}</Link>}
        <span>{t("Page","পৃষ্ঠা")} {page.toLocaleString(language)} / {pageCount.toLocaleString(language)}</span>
        {page < pageCount && <Link href={pageUrl(page+1)} rel="next">{t("Next page","পরের পৃষ্ঠা")}</Link>}
      </nav>}
    </div>
  </main>;
}

