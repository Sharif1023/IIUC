"use client";
import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, CalendarDays, ChevronLeft, ChevronRight, Clock3, Download, MapPin, Search, SlidersHorizontal } from "lucide-react";
import type { PublicSeedItem } from "@/content/public-seed";
import { useLanguage } from "@/components/public/Language";
import { ShareLinks } from "@/components/public/ShareLinks";
import { academicHref, academicLinks } from "@/components/academics/catalog";
import { PublicationBody, PublicationExtras } from "./PublicationExtras";
import { publicImageSource } from "@/content/site-settings";
import { mediaReference, readGalleryImages, type GalleryImage } from "@/content/editorial";
import { sections, type SectionKey } from "./sections";

const sectionKeys = Object.keys(sections) as SectionKey[];
const campusPhotos: GalleryImage[] = [
  {src:"/images/campus.webp",alt:"University courtyard",altBn:"বিশ্ববিদ্যালয় প্রাঙ্গণ"},
  {src:"/images/library.webp",alt:"University library",altBn:"বিশ্ববিদ্যালয় গ্রন্থাগার"},
  {src:"/images/lab.webp",alt:"Research studio",altBn:"গবেষণা স্টুডিও"},
  {src:"/images/community.webp",alt:"Student spaces",altBn:"শিক্ষার্থীদের স্থান"},
];
export const formatPublicationDate = (date: string, lang: string) => {
  const value = new Date(date + "T12:00:00Z");
  return Number.isFinite(value.getTime()) ? value.toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : date;
};

export function Crumbs({ section, current }: { section?: SectionKey; current?: string }) {
  const { t } = useLanguage();
  return <nav className="ex-crumbs" aria-label={t("Breadcrumb", "পৃষ্ঠার অবস্থান")}>
    <Link href="/">{t("Home", "প্রচ্ছদ")}</Link><ChevronRight size={13} />
    {section || current ? <Link href="/explore">{t("Explore", "অন্বেষণ")}</Link> : <span aria-current="page">{t("Explore", "অন্বেষণ")}</span>}
    {section && <><ChevronRight size={13} />{current ? <Link href={"/explore/" + section}>{t(sections[section][0], sections[section][1])}</Link> : <span aria-current="page">{t(sections[section][0], sections[section][1])}</span>}</>}
    {current && <><ChevronRight size={13} /><span aria-current="page">{current}</span></>}
  </nav>;
}

export function SectionHero({ section, heading }: {section?: SectionKey; heading?: readonly [string, string]}) {
  const { t } = useLanguage();
  const info = section ? sections[section] : ["Explore Alderwick", "অল্ডারউইক অন্বেষণ", "Find programs, people and stories from across the university.", "বিশ্ববিদ্যালয়ের প্রোগ্রাম, মানুষ ও গল্প খুঁজে নিন।", "campus"];
  const title = heading ? t(...heading) : t(info[0],info[1]);
  return <div className="ex-hero"><div className="ex-width"><Crumbs section={section} current={heading ? title : undefined} />
    <div className="ex-hero-grid"><div><div className="ex-eyebrow"><i />{t("University directory", "বিশ্ববিদ্যালয় নির্দেশিকা")}</div><h1>{title}</h1><p>{t(info[2],info[3])}</p></div>
      <div className="ex-hero-photo"><Image fill sizes="(max-width: 700px) 100vw, 34vw" src={"/images/" + info[4] + ".webp"} alt="" preload /></div>
    </div></div></div>;
}

export function Directory() {
  const {t} = useLanguage();
  return <main id="main-content" className="ex-main"><SectionHero /><div className="ex-width ex-section"><h2>{t("Browse by subject","বিষয় অনুযায়ী দেখুন")}</h2><div className="ex-cards">{sectionKeys.map(key => <Link className="ex-card" href={"/explore/" + key} key={key}><ArrowUpRight size={20} /><h3>{t(sections[key][0],sections[key][1])}</h3><p>{t(sections[key][2],sections[key][3])}</p></Link>)}</div></div></main>;
}

interface SectionProps {
  section: SectionKey;
  items: PublicSeedItem[];
  initialSearch: string;
  initialCategory: string;
  initialFaculty: string;
}

export function SectionDirectory({ section,items,initialSearch,initialCategory,initialFaculty }: SectionProps) {
  const {language,t} = useLanguage();
  const [search,setSearch] = useState(initialSearch);
  const [category,setCategory] = useState(initialCategory);
  const [faculty,setFaculty] = useState(initialFaculty);
  const categories = Array.from(new Set(items.map(item => item.meta.category || item.kind))).sort();
  const faculties = Array.from(new Set(items.map(item => item.meta.faculty).filter(Boolean))).sort();
  const normalized = search.trim().toLowerCase();
  const visible = items.filter(item => (!category || [item.meta.category,item.kind,item.meta.level].some(value => value?.toLowerCase() === category.toLowerCase())) && (!faculty || item.meta.faculty?.toLowerCase() === faculty.toLowerCase()) && (!normalized || [item.title,item.meta.titleBn,item.description,item.meta.descriptionBn,item.meta.faculty,item.meta.category].filter(Boolean).some(text => text.toLowerCase().includes(normalized))));
  if (section === "events") visible.sort((a,b) => (a.meta.date || "").localeCompare(b.meta.date || ""));
  if (section === "notices" || section === "news") visible.sort((a,b) => (b.meta.date || "").localeCompare(a.meta.date || ""));
  const clear = () => {setSearch("");setCategory("");setFaculty("");};
  return <main id="main-content" className="ex-main"><SectionHero section={section} /><div className="ex-width ex-section">
    {section === "admissions" && <div className="ex-strip"><div><strong>{t("Ready to apply?","আবেদনের জন্য প্রস্তুত?")}</strong><p>{t("Create an applicant account or continue your draft.","অ্যাকাউন্ট খুলুন অথবা আপনার খসড়া সম্পূর্ণ করুন।")}</p></div><Link className="ex-btn" href="/apply">{t("Apply online","অনলাইনে আবেদন")}<ArrowUpRight size={17}/></Link></div>}
    <div className="ex-directory-head"><h2>{section === "academics" ? t("Programs & faculties","প্রোগ্রাম ও অনুষদ") : t("In this section","এই বিভাগে")}</h2><span aria-live="polite">{new Intl.NumberFormat(language).format(visible.length)} {t(visible.length === 1 ? "entry" : "entries","টি প্রকাশনা")}</span></div>
    <div className="ex-filters"><label className="ex-search"><Search size={17}/><input aria-label={t("Search entries","প্রকাশনা অনুসন্ধান")} placeholder={t("Search this section","এই বিভাগে খুঁজুন")} value={search} onChange={e=>setSearch(e.target.value)}/></label>
      <label className="ex-filter"><SlidersHorizontal size={16}/><select aria-label={t("Category","বিভাগ")} value={category} onChange={e=>setCategory(e.target.value)}><option value="">{t("All categories","সব বিভাগ")}</option>{category && !categories.includes(category) && <option value={category}>{category}</option>}{categories.map(c=><option key={c}>{c}</option>)}</select></label>
      {faculties.length>0 && <label className="ex-filter"><select aria-label={t("Faculty","অনুষদ")} value={faculty} onChange={e=>setFaculty(e.target.value)}><option value="">{t("All faculties","সব অনুষদ")}</option>{faculties.map(f=><option key={f}>{f}</option>)}</select></label>}
      {(category || search || faculty) && <button className="ex-text-btn" type="button" onClick={clear}>{t("Clear filters","ফিল্টার মুছুন")}</button>}
    </div>
    <div className="ex-rows">{visible.map(item => <Link className="ex-row" key={item.slug} href={"/explore/"+section+"/"+item.slug}><div><div className="ex-meta">{item.meta.category || item.kind}{item.meta.date && <><i/>{formatPublicationDate(item.meta.date,language)}</>}</div><h3>{t(item.title,item.meta.titleBn || item.title)}</h3><p>{t(item.description,item.meta.descriptionBn || item.description)}</p></div><ArrowRight aria-hidden size={23}/></Link>)}</div>
    {visible.length === 0 && <div className="ex-empty"><BookOpen size={27}/><h3>{items.length ? t("No matching entries","মিলে যাওয়া প্রকাশনা নেই") : t("No entries published yet","এখনও প্রকাশনা নেই")}</h3>{items.length>0 && <button className="ex-text-btn" onClick={clear}>{t("Clear filters","ফিল্টার মুছুন")}</button>}</div>}
  </div></main>;
}

function PhotoViewer({ images,tour,label }: {images:GalleryImage[];tour:boolean;label:string}) {
  const {t} = useLanguage();
  const [index,setIndex]=useState(0);
  const current=Math.min(index,images.length-1);
  const photo=images[current];
  const description=t(photo.alt,photo.altBn||photo.alt);
  return <section className="ex-photo-view" aria-label={label}>
    <div className="ex-photo-frame"><Image fill src={photo.src} alt={description} unoptimized={Boolean(mediaReference(photo.src))} sizes="(max-width: 800px) 100vw, 64vw" /></div>
    <div className="ex-photo-controls"><p aria-live="polite"><small>{tour ? t("STOP","স্থান") : t("PHOTO","ছবি")} {current+1} / {images.length}</small><br/>{description}</p>
    {images.length>1&&<div><button type="button" aria-label={t("Previous photo","আগের ছবি")} onClick={()=>setIndex((current+images.length-1)%images.length)}><ChevronLeft size={19}/></button><button type="button" aria-label={t("Next photo","পরের ছবি")} onClick={()=>setIndex((current+1)%images.length)}><ChevronRight size={19}/></button></div>}</div>
  </section>;
}

export function Publication({section,item,children}:{section:SectionKey;item:PublicSeedItem;children?:ReactNode}) {
  const { t,language }=useLanguage();
  const title=t(item.title,item.meta.titleBn || item.title);
  const facts=[["Award","ডিগ্রি",item.meta.award],["Study level","শিক্ষার স্তর",item.meta.level],["Duration","সময়কাল",item.meta.duration],["Faculty","অনুষদ",item.meta.faculty]].filter(f=>f[2]);
  const image = publicImageSource(item.meta.image);
  const album=readGalleryImages(item.meta.galleryImages);
  const photos=album??(item.meta.gallery?campusPhotos:[]);
  const richAcademic = section === "academics" && Object.hasOwn(academicLinks,item.kind) ? academicHref(item) : undefined;
  const links = section === "contact" ? [["/apply", "Apply online", "অনলাইনে আবেদন"],["/portal", "Open the portal", "পোর্টাল খুলুন"],["/explore/admissions/application-guide", "Application guide", "আবেদনের নির্দেশিকা"]]
    : [["/explore/"+section,sections[section][0],sections[section][1]],["/explore","University directory","বিশ্ববিদ্যালয় নির্দেশিকা"]];
  return <main id="main-content" className="ex-main"><header className="ex-story-head"><div className="ex-width"><Crumbs section={section} current={title} /><div className="ex-eyebrow"><i/>{item.meta.category || item.kind}</div><h1>{title}</h1><p>{t(item.description,item.meta.descriptionBn || item.description)}</p>
    {(item.meta.date || item.meta.time || item.meta.location) && <div className="ex-story-meta">{item.meta.date && <span><CalendarDays size={15}/>{formatPublicationDate(item.meta.date,language)}</span>}{item.meta.time && <span><Clock3 size={15}/>{item.meta.time}</span>}{item.meta.location && <span><MapPin size={15}/>{item.meta.location}</span>}</div>}
  </div></header><div className="ex-width ex-article-grid"><article>
    {item.meta.gallery === "video" ? <video controls preload="metadata" poster="/images/campus.webp" className="ex-story-video" aria-label={title}><source src="/images/campus-film.mp4" type="video/mp4"/><track kind="captions" src="/images/campus-film.vtt" srcLang="en" label="English" default/></video> : photos.length>0 ? <PhotoViewer images={photos} tour={item.meta.gallery==="tour"} label={album?title:t("Campus photographs","ক্যাম্পাসের ছবি")}/> : image && <div className="ex-story-photo"><Image src={image} alt={item.meta.imageAlt||""} unoptimized={Boolean(mediaReference(image))} fill sizes="(max-width: 800px) 100vw, 60vw" /></div>}
    <h2>{item.kind==="program" ? t("Program overview","প্রোগ্রামের পরিচিতি") : t("Overview","পরিচিতি")}</h2>
    <PublicationBody body={item.body} meta={item.meta}/>
    <PublicationExtras meta={item.meta}/>
    {children}
    {item.meta.attachment === "true" && <a className="ex-text-link" href={"/api/content/"+item.slug+"/document"} download><Download size={17}/>{t("Download publication","প্রকাশনা ডাউনলোড করুন")}</a>}
    {richAcademic && <Link className="ex-text-link" href={richAcademic}>{t("Open full academic profile","সম্পূর্ণ একাডেমিক তথ্য দেখুন")}<ArrowUpRight size={17}/></Link>}
    {(item.kind==="program" || section==="admissions") && <Link className="ex-btn" href={item.kind==="program" ? "/apply?program="+encodeURIComponent(item.slug) : "/apply"}>{t("Apply online","অনলাইনে আবেদন")}<ArrowUpRight size={17}/></Link>}
  </article><aside>{facts.length>0 && <div className="ex-aside-box"><h3>{t("At a glance","এক নজরে")}</h3><dl>{facts.map(([en,bn,val])=><div key={en}><dt>{t(en,bn)}</dt><dd>{val}</dd></div>)}</dl></div>}
    <div className="ex-aside-box"><h3>{t("Explore further","আরও দেখুন")}</h3>{links.map(([url,en,bn])=><Link key={url} href={url}>{t(en,bn)}<ArrowRight size={15}/></Link>)}</div>
    <div className="ex-aside-box"><h3>{t("Share this page","এই পৃষ্ঠা শেয়ার করুন")}</h3><ShareLinks/></div><small className="ex-demo">{t("Editable demonstration content","সম্পাদনাযোগ্য নমুনা প্রকাশনা")}</small>
  </aside></div><div className="ex-width ex-back"><Link href={"/explore/"+section}><ArrowLeft size={16}/>{t(sections[section][0],sections[section][1])}</Link></div></main>;
}
