"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { PublicSeedItem } from "@/content/public-seed";
import { campusToday } from "@/content/public-archives";
import { isOpenVacancy } from "@/content/recruitment";
import { useLanguage } from "@/components/public/Language";
import "./service-publication.css";

type Item = PublicSeedItem;
type Records = { records: Item[] };

function detailHref(item: Item) {
  return `/explore/${item.meta.section}/${item.slug}`;
}

function valuesFor(records: Item[], key: string) {
  return Array.from(new Set(records.map(record => record.meta[key]).filter(Boolean))).sort();
}

function ResultCount({ count }: { count: number }) {
  const { t, language } = useLanguage();
  return (
    <p className="srv-count" role="status">
      {new Intl.NumberFormat(language).format(count)} {t(count === 1 ? "record" : "records", "টি রেকর্ড")}
    </p>
  );
}

function Catalogue({ records }: Records) {
  const { t } = useLanguage();
  const [query, setQuery] = useState("");
  const [format, setFormat] = useState("");
  const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const filtered = records.filter(record => {
    const { callNumber, contributor, subject, titleBn } = record.meta;
    const indexText = [record.title, record.description, titleBn, callNumber, contributor, subject]
      .join(" ").toLocaleLowerCase();
    return (!format || record.meta.format === format) && terms.every(term => indexText.includes(term));
  });

  return (
    <section className="srv-tool" aria-labelledby="srv-catalogue">
      <h2 id="srv-catalogue">{t("Search the catalogue", "ক্যাটালগ অনুসন্ধান")}</h2>
      <div className="ex-filters">
        <label className="ex-search">
          <Search size={18} aria-hidden />
          <input type="search" aria-label={t("Catalogue search terms", "ক্যাটালগ অনুসন্ধান শব্দ")}
            placeholder={t("Title, subject or call number", "শিরোনাম, বিষয় বা কল নম্বর")}
            value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        <label className="ex-filter">
          <select aria-label={t("Item format", "প্রকাশনার ধরন")} value={format}
            onChange={event => setFormat(event.target.value)}>
            <option value="">{t("All formats", "সব ধরন")}</option>
            {valuesFor(records, "format").map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
      </div>
      <ResultCount count={filtered.length} />
      {filtered.length ? <ul className="srv-catalogue-results">
        {filtered.map(record => <li key={record.slug}>
          <Link href={detailHref(record)}>
            <BookOpen size={19} aria-hidden />
            <span>
              <strong>{t(record.title, record.meta.titleBn || record.title)}</strong>
              <small>{[record.meta.format, record.meta.callNumber, record.meta.availability].filter(Boolean).join(" · ")}</small>
            </span>
            <ArrowRight size={17} aria-hidden />
          </Link>
        </li>)}
      </ul> : <p className="ex-empty">{t("No catalogue records match your search.", "অনুসন্ধানের সঙ্গে মেলে এমন কোনো রেকর্ড নেই।")}</p>}
    </section>
  );
}

function LibraryStatistics({ records }: Records) {
  const { t, language } = useLanguage();
  const number = new Intl.NumberFormat(language);
  return (
    <section className="srv-tool" aria-labelledby="srv-statistics">
      <h2 id="srv-statistics">{t("Published catalogue counts", "প্রকাশিত ক্যাটালগ রেকর্ড সংখ্যা")}</h2>
      <dl className="srv-stats">
        <div><dt>{t("All records", "সব রেকর্ড")}</dt><dd>{number.format(records.length)}</dd></div>
        {valuesFor(records, "format").map(format => <div key={format}>
          <dt>{format}</dt><dd>{number.format(records.filter(record => record.meta.format === format).length)}</dd>
        </div>)}
      </dl>
    </section>
  );
}

function VacancyBoard({ records }: Records) {
  const { t } = useLanguage();
  const [availableOn] = useState(campusToday);
  const vacancies = records.filter(item => item.kind === "vacancy");
  return (
    <section className="srv-tool" aria-labelledby="srv-vacancies">
      <h2 id="srv-vacancies">{t("Published vacancies", "প্রকাশিত শূন্যপদ")}</h2>
      <ResultCount count={vacancies.length} />
      {vacancies.length ? <ul className="srv-catalogue-results">
        {vacancies.map(item => <li key={item.slug}>
          <Link href={detailHref(item)}>
            <BookOpen size={19} aria-hidden />
            <span>
              <strong>{t(item.title, item.meta.titleBn || item.title)}</strong>
              <small>{isOpenVacancy(item, availableOn) ? t("Accepting sample applications", "নমুনা আবেদন নেওয়া হচ্ছে") : t("Applications closed", "আবেদন বন্ধ")}</small>
            </span>
            <ArrowRight size={17} aria-hidden />
          </Link>
        </li>)}
      </ul> : <p className="ex-empty">{t("No vacancies are published.", "কোনো শূন্যপদ প্রকাশিত নেই।")}</p>}
    </section>
  );
}

function Schedule({ records, audience, day }: Records & { audience?: string; day?: string }) {
  const { t } = useLanguage();
  const filters = [
    { key: "route", label: t("Route", "রুট"), all: t("All routes", "সব রুট") },
    { key: "audience", label: t("Passenger group", "যাত্রীর ধরন"), all: t("All passenger groups", "সব যাত্রী") },
    { key: "day", label: t("Service day", "সেবার দিন"), all: t("All service days", "সব দিন") },
  ];
  const [selected, setSelected] = useState<Record<string, string>>({
    route: "",
    audience: valuesFor(records, "audience").includes(audience || "") ? audience || "" : "",
    day: valuesFor(records, "day").includes(day || "") ? day || "" : "",
  });
  const visible = records.filter(record => filters.every(({ key }) =>
    !selected[key] || record.meta[key] === selected[key] ||
    (key === "audience" && record.meta[key] === "All riders"),
  )).sort((a, b) => (a.meta.departureTime || "").localeCompare(b.meta.departureTime || ""));
  return (
    <section className="srv-tool" aria-labelledby="srv-schedule">
      <h2 id="srv-schedule">{t("Service departures", "বাস ছাড়ার সময়")}</h2>
      <div className="ex-filters">
        {filters.map(({ key, label, all }) => <label className="ex-filter" key={key}>
          <select aria-label={label} value={selected[key]} onChange={event => {
            const value = event.target.value;
            setSelected(previous => ({ ...previous, [key]: value }));
          }}>
            <option value="">{all}</option>
            {valuesFor(records, key).map(value => <option key={value}>{value}</option>)}
          </select>
        </label>)}
      </div>
      <ResultCount count={visible.length} />
      {visible.length ? (
        <div className="srv-table-scroll" tabIndex={0} role="region" aria-label={t("Departure timetable", "বাসের সময়সূচি")}>
          <table className="srv-table">
            <thead><tr>
              <th scope="col">{t("Time", "সময়")}</th>
              <th scope="col">{t("Route", "রুট")}</th>
              <th scope="col">{t("Journey", "যাত্রাপথ")}</th>
              <th scope="col">{t("Service days", "সেবার দিন")}</th>
              <th scope="col">{t("Riders", "যাত্রী")}</th>
            </tr></thead>
            <tbody>{visible.map(item => <tr key={item.slug}>
              <td>{item.meta.departureTime}</td>
              <th scope="row"><Link href={detailHref(item)}>{item.meta.route}</Link></th>
              <td>{item.meta.from} → {item.meta.to}</td><td>{item.meta.day}</td><td>{item.meta.audience}</td>
            </tr>)}</tbody>
          </table>
        </div>
      ) : <p className="ex-empty">{t("No services match these filters.", "এই ফিল্টারে কোনো সেবা পাওয়া যায়নি।")}</p>}
    </section>
  );
}

function Recruitment({ records, selection }: Records & { selection?: string }) {
  const { t } = useLanguage();
  const [state, setState] = useState<"idle" | "sending" | "saved">("idle");
  const [error, setError] = useState("");
  const [availableOn] = useState(campusToday);
  const vacancies = records.filter(item => isOpenVacancy(item, availableOn));
  const defaultVacancy = vacancies.some(item => item.slug === selection) ? selection : "";
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === "sending") return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setError("");
    setState("sending");
    try {
      const response = await fetch("/api/recruitment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fields),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setError(data?.error || t("Unable to send your submission.", "আবেদনটি পাঠানো যায়নি।"));
        setState("idle");
        return;
      }
      setState("saved");
    } catch {
      setError(t("Unable to send your submission. Try again.", "আবেদন পাঠানো যায়নি। আবার চেষ্টা করুন।"));
      setState("idle");
    }
  }
  return (
    <section className="srv-tool ex-form-panel" aria-labelledby="srv-recruitment">
      <h2 id="srv-recruitment">{t("Recruitment application", "নিয়োগ আবেদন")}</h2>
      {state === "saved" ? <p role="status" className="srv-confirmation">
        {t("Your application was received.", "আপনার আবেদন পেয়েছি।")}
      </p> : vacancies.length ? <form onSubmit={submit}>
        <label>{t("Vacancy", "শূন্যপদ")}
          <select required name="vacancySlug" defaultValue={defaultVacancy}>
            <option value="">{t("Choose a vacancy", "পদ বেছে নিন")}</option>
            {vacancies.map(item => <option value={item.slug} key={item.slug}>{t(item.title, item.meta.titleBn || item.title)}</option>)}
          </select>
        </label>
        <label>{t("Name", "নাম")}<input name="name" required maxLength={100} autoComplete="name" /></label>
        <label>{t("Email address", "ইমেইল ঠিকানা")}
          <input type="email" name="email" required maxLength={254} autoComplete="email" />
        </label>
        <label>{t("Supporting statement", "আবেদনের অনুচ্ছেদ")}
          <textarea name="statement" minLength={20} maxLength={4000} rows={5} required />
          <small>{t("Use 20–4,000 characters and sample information.", "২০–৪,০০০ অক্ষর ও নমুনা তথ্য ব্যবহার করুন।")}</small>
        </label>
        {error && <p className="ex-error" role="alert">{error}</p>}
        <button className="ex-btn" type="submit" disabled={state === "sending"}>
          {t(state === "sending" ? "Submitting…" : "Submit application", state === "sending" ? "পাঠানো হচ্ছে…" : "আবেদন জমা দিন")}
        </button>
      </form> : <p className="ex-empty">{t("No vacancies are accepting applications.", "বর্তমানে কোনো পদে আবেদন নেওয়া হচ্ছে না।")}</p>}
    </section>
  );
}

export function ServicePublication({
  item, records, selection, audience, day,
}: Records & { item: Item; selection?: string; audience?: string; day?: string }) {
  switch (item.meta.serviceView) {
    case "opac":
      return <Catalogue records={records.filter(record => record.kind === "library-record")} />;
    case "library-statistics":
      return <LibraryStatistics records={records.filter(record => record.kind === "library-record")} />;
    case "schedule":
      return <Schedule records={records.filter(record => record.kind === "transport-departure")} audience={audience} day={day} />;
    case "recruitment":
      return <Recruitment records={records} selection={selection} />;
    case "vacancies":
      return <VacancyBoard records={records} />;
    default:
      return null;
  }
}
