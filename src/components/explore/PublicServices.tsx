"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowUpRight, BadgeCheck, Building2, CircleAlert, Compass, LibraryBig, MapPin, Microscope, Search, UsersRound } from "lucide-react";
import { useLanguage } from "@/components/public/Language";
import { Newsletter } from "@/components/public/SiteChrome";
import { academicHref, academicLinks } from "@/components/academics/catalog";
import { categoriesFor, isArchiveSection } from "@/content/public-archives";
import type { PublicSeedItem } from "@/content/public-seed";
import { sections, type SectionKey } from "./sections";
import { formatPublicationDate } from "./Directory";
import "./public-services.css";

type Certificate = { award: string; issuedOn: string; status: "valid" | "revoked"; demo: boolean };
type VerificationResult = { certificate: Certificate | null };

function CertificateVerification() {
  const { t, language } = useLanguage();
  const [reference,setReference] = useState("");
  const [result,setResult] = useState<VerificationResult>();
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setResult(undefined);
    setError("");
    try {
      const response = await fetch("/api/certificates/verify", {
        method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({reference}),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Verification is unavailable.");
      setResult(data);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t("Verification is unavailable.", "যাচাই সেবা এখন পাওয়া যাচ্ছে না।"));
    } finally {
      setBusy(false);
    }
  }

  return <section className="public-service-panel">
    <h2>{t("Check a reference","সনদের তথ্য যাচাই করুন")}</h2>
    <form onSubmit={verify} className="service-search">
      <label><span>{t("Certificate reference","সনদ নম্বর")}</span>
        <input value={reference} onChange={event=>{setReference(event.target.value);setResult(undefined);setError("");}}
          placeholder="AU-DEMO-8M7K2XJ4" minLength={8} maxLength={64} autoCapitalize="characters" autoComplete="off" disabled={busy} required/>
      </label>
      <button className="ex-btn" type="submit" disabled={busy}>{busy ? t("Checking…","যাচাই হচ্ছে…") : t("Verify certificate","সনদ যাচাই করুন")}</button>
    </form>
    <p className="service-note">{t("Try a marked demonstration reference.","নমুনা সনদ নম্বর ব্যবহার করে দেখুন।")}</p>
    <div className="service-links">
      {[["AU-DEMO-8M7K2XJ4",t("Use valid sample","বৈধ নমুনা ব্যবহার করুন")],
        ["AU-DEMO-2QC9V6N3",t("Use revoked sample","বাতিল নমুনা ব্যবহার করুন")]].map(([code,label])=>
        <button key={code} type="button" className="ex-text-btn" disabled={busy} onClick={()=>{setReference(code);setResult(undefined);setError("");}}>{label}</button>)}
    </div>
    {error && <p className="ex-error" role="alert">{error}</p>}
    {result && <div className="service-result" role="status">
      {result.certificate?.status === "valid" ? <BadgeCheck size={22}/> : <CircleAlert size={22}/>}
      <div>
        <strong>{result.certificate?.status === "valid" ? t("Valid certificate","বৈধ সনদ") : result.certificate ?
          t("Revoked certificate","বাতিল সনদ") : t("No matching certificate","এই নম্বরে কোনো সনদ পাওয়া যায়নি")}</strong>
        {result.certificate && <p>{result.certificate.award} · {formatPublicationDate(result.certificate.issuedOn,language)}
          {result.certificate.demo && <> · {t("Demonstration record","নমুনা তথ্য")}</>}</p>}
      </div>
    </div>}
  </section>;
}

const landmarks = [
  { key:"courtyard", title:"Central courtyard", bn:"কেন্দ্রীয় প্রাঙ্গণ", icon:Building2, href:"/explore/galleries/virtual-campus-tour", description:"The arrival and orientation point for the fictional campus. The main loop connects it to all three learning spaces.", descriptionBn:"নমুনা ক্যাম্পাসে প্রবেশ ও দিকনির্দেশনার স্থান। প্রধান পথটি তিনটি শিক্ষাস্থলকে সংযুক্ত করে।" },
  { key:"library", title:"Central library", bn:"কেন্দ্রীয় গ্রন্থাগার", icon:LibraryBig, href:"/explore/library", description:"The shared reading rooms and research support desk are on the west side of the campus route.", descriptionBn:"পাঠকক্ষ ও গবেষণা সহায়তা ডেস্ক ক্যাম্পাস পথের পশ্চিমে।" },
  { key:"lab", title:"Research studio", bn:"গবেষণা স্টুডিও", icon:Microscope, href:"/explore/research", description:"Follow the path east from the courtyard to reach the illustrative labs and collaboration studios.", descriptionBn:"প্রাঙ্গণ থেকে পূর্বের পথ ধরে নমুনা গবেষণাগার ও যৌথ স্টুডিওতে যান।" },
  { key:"commons", title:"Student commons", bn:"শিক্ষার্থী মিলনকেন্দ্র", icon:UsersRound, href:"/explore/campus-life", description:"The south end of the loop leads to fictional student spaces and gathering points.", descriptionBn:"বৃত্তাকার পথের দক্ষিণে শিক্ষার্থীদের মিলনস্থল।" },
] as const;

function CampusMap() {
  const { t } = useLanguage();
  const [selected,setSelected] = useState<(typeof landmarks)[number]>(landmarks[0]);
  return <section className="public-service-panel">
    <h2>{t("Campus schematic","ক্যাম্পাসের চিত্র")}</h2>
    <div className="campus-schematic" aria-label={t("Illustrative campus layout","ক্যাম্পাসের নমুনা চিত্র")}>
      <div className="campus-compass" aria-label={t("North","উত্তর")}><Compass size={22}/>{t("North","উত্তর")}</div>
      {landmarks.map(place=>{
        const {key,title,bn,icon:Icon}=place;
        return <button key={key} type="button" className={"campus-node campus-node-"+key}
          aria-pressed={selected.key===key} onClick={()=>setSelected(place)}><Icon size={20}/>{t(title,bn)}</button>;
      })}
    </div>
    <div className="service-result" aria-live="polite"><MapPin size={23}/><div>
      <strong>{t(selected.title,selected.bn)}</strong><p>{t(selected.description,selected.descriptionBn)}</p>
      <Link className="ex-text-btn" href={selected.href}>{t("See visitor information","দর্শনার্থীর তথ্য দেখুন")} <ArrowUpRight size={15}/></Link>
    </div></div>
  </section>;
}

function PublishedDirectory({ records, sitemap }: { records: PublicSeedItem[]; sitemap: boolean }) {
  const { t } = useLanguage();
  const [query,setQuery] = useState("");
  const resourceLinks = [
    ["/","Home","প্রচ্ছদ"],["/explore","University directory","বিশ্ববিদ্যালয় নির্দেশিকা"],
    ["/programs","Program finder","প্রোগ্রাম অনুসন্ধান"],["/faculties","Faculties","অনুষদ"],
    ["/departments","Departments","বিভাগ"],["/people","Faculty and staff","শিক্ষক ও কর্মী"],
    ["/apply","Apply online","অনলাইনে আবেদন"],["/portal","University portals","বিশ্ববিদ্যালয় পোর্টাল"],
  ];
  const groups = sitemap ? Object.keys(sections) as SectionKey[] : ["contact","administration","admissions","library","iqac","transport","careers"] as SectionKey[];
  const term = query.trim().toLowerCase();
  const visibleGroups = groups.flatMap(group => {
    const rows = records.filter(record => record.meta.section === group && (!term ||
      [record.title,record.meta.titleBn,record.description,record.meta.descriptionBn,record.meta.category]
        .some(value => value?.toLowerCase().includes(term))));
    return rows.length ? [{group, rows}] : [];
  });
  return <section className="public-service-panel">
    <h2>{sitemap ? t("Browse pages","পৃষ্ঠাগুলো দেখুন") : t("Find an office","দপ্তর খুঁজুন")}</h2>
    {sitemap && <div className="service-links">{resourceLinks.map(([url,en,bn])=><Link key={url} href={url}>{t(en,bn)}<ArrowUpRight size={15}/></Link>)}</div>}
    <label className="service-directory-search"><Search size={17}/><input type="search"
      aria-label={t("Filter the directory","নির্দেশিকা ফিল্টার করুন")} placeholder={t("Filter this directory","এই নির্দেশিকায় খুঁজুন")} value={query} onChange={event=>setQuery(event.target.value)}/></label>
    {visibleGroups.map(({group,rows})=>{
      const [en,bn]=sections[group];
      return <details className="service-directory-group" key={group} open={term ? true : undefined}>
        <summary>{t(en,bn)} <small>({rows.length})</small></summary>
        <ul>
          <li><Link href={"/explore/"+group}>{t("Section overview","বিভাগের পরিচিতি")}</Link></li>
          {isArchiveSection(group) && Object.entries(categoriesFor(group)).map(([slug,label])=>
            <li key={slug}><Link href={"/explore/"+group+"/category/"+slug}>{t(...label)}</Link></li>)}
          {rows.map(item=><li key={item.slug}><Link href={group === "academics" && Object.hasOwn(academicLinks,item.kind) ? academicHref(item) : "/explore/"+group+"/"+item.slug}>{t(item.title,item.meta.titleBn || item.title)}</Link></li>)}
        </ul>
      </details>;
    })}
    {term && !visibleGroups.length &&
      <p role="status">{t("No matching entries.","কোনো ফলাফল পাওয়া যায়নি।")}</p>}
  </section>;
}

export function PublicServices({ view, records }: { view?: string; records: PublicSeedItem[] }) {
  switch (view) {
    case "certificate": return <CertificateVerification/>;
    case "map": return <CampusMap/>;
    case "newsletter": return <section className="public-service-panel newsletter-service"><Newsletter/></section>;
    case "sitemap": return <PublishedDirectory records={records} sitemap/>;
    case "offices": return <PublishedDirectory records={records} sitemap={false}/>;
    default: return null;
  }
}

