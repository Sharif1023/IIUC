"use client";
import {Fragment,useEffect,useState, type ReactNode} from "react";
import Link from "next/link";
import Image from "next/image";
import {ArrowRight,ArrowUpRight,BookMarked,Building2,CalendarDays,ChevronDown,ChevronLeft,ChevronRight,Compass,FlaskConical,GraduationCap,Images,Landmark,MapPin,Megaphone,Microscope,Pause,Play,Search,UsersRound,Video} from "lucide-react";
import {useLanguage} from "./Language";
import {Modal} from "./Modal";
import {useSiteConfig} from "./SiteConfig";
import {mediaReference} from "@/content/editorial";
import {isDefaultHomepageKey,publicImageSource,type DefaultHomepageKey,type HomepageCopy,type HomepageSection} from "@/content/site-settings";
import type {ContentItem as StoredContentItem} from "@/server/content";
type ContentItem = Pick<StoredContentItem,"id"|"slug"|"kind"|"title"|"description"|"meta">;

const slides=[
 {img:"campus",label:["Welcome to Alderwick","আল্ডারউইকে স্বাগতম"],first:["Where curiosity","যেখানে কৌতূহল"],second:["shapes tomorrow.","আগামী গড়ে তোলে।"],desc:["Discover a community of thinkers, makers and explorers. Find your path at Alderwick University.","চিন্তক, নির্মাতা ও অনুসন্ধিৎসুদের জগতে আল্ডারউইক বিশ্ববিদ্যালয়ে নিজের পথ খুঁজুন।"],place:["University Quadrangle","বিশ্ববিদ্যালয় প্রাঙ্গণ"],alt:"Sunlit red-brick academic hall and clock tower beyond the university lawn",url:"/explore/academics",cta:["Explore Academics","শিক্ষা কার্যক্রম দেখুন"]},
 {img:"lab",label:["Research at Alderwick","আল্ডারউইকে গবেষণা"],first:["Ask a question.","প্রশ্ন করুন।"],second:["Make a discovery.","আবিষ্কার করুন।"],desc:["Step inside the studios and labs where students explore ideas across disciplines.","বিভিন্ন বিষয়ের শিক্ষার্থীদের ভাবনা ও কাজের গবেষণাগারগুলো ঘুরে দেখুন।"],place:["Research Studio","গবেষণা স্টুডিও"],alt:"Two students investigating a project together in the science laboratory",url:"/explore/research",cta:["Explore Research","গবেষণা দেখুন"]},
 {img:"community",label:["Life at Alderwick","আল্ডারউইকে জীবন"],first:["Meet your people.","মানুষকে জানুন।"],second:["Find your place.","নিজের স্থান খুঁজুন।"],desc:["Follow your interests beyond the classroom through student societies, gatherings and campus spaces.","ক্লাসের বাইরেও ক্লাব, আড্ডা আর ক্যাম্পাসের নানা আয়োজনে নিজের আগ্রহকে অনুসরণ করুন।"],place:["Campus Gardens","ক্যাম্পাস উদ্যান"],alt:"Students sharing notebooks in a small group on the campus lawn",url:"/explore/campus-life",cta:["Discover Campus Life","ক্যাম্পাস জীবন দেখুন"]}
];
const linkTo=(item:ContentItem)=>"/explore/"+item.meta.section+"/"+item.slug;
const byDate=(a:ContentItem,b:ContentItem)=>(b.meta.date||"").localeCompare(a.meta.date||"");
function Kicker({children}:{children:ReactNode}){return <div className="au-kicker"><i/>{children}</div>;}
function TextLink({href,children}:{href:string;children:ReactNode}){return <Link className="au-text-link" href={href}>{children}<ArrowUpRight size={16}/></Link>;}
function HomeHero({copy}:{copy:HomepageCopy}){
 const {t}=useLanguage(),[index,setIndex]=useState(0);
 const s=slides[index],change=(d:number)=>setIndex((index+d+slides.length)%slides.length);
 const tr=(v:string[])=>t(v[0],v[1]);
 const custom=index===0?copy:{};
 const heading=t(custom.heading||"",custom.headingBn||custom.heading||"");
 const image=publicImageSource(custom.imageUrl);
 return <section className="au-hero" aria-roledescription="carousel" aria-label={t("Campus highlights","ক্যাম্পাসের বিশেষ আয়োজন")}>
 <Image key={s.img} src={image||"/images/"+s.img+".webp"} alt={image?custom.imageAlt||"":s.alt} unoptimized={Boolean(mediaReference(image))} fill sizes="100vw" priority={index===0} className="hero-photo"/>
 <div className="hero-shade"/><div className="au-wrap hero-inner"><div className="hero-copy" aria-live="polite"><Kicker>{tr(s.label)}</Kicker><h1>{heading||<>{tr(s.first)}<br/><em>{tr(s.second)}</em></>}</h1><p>{t(custom.description||s.desc[0],custom.descriptionBn||custom.description||s.desc[1])}</p>
 <div className="hero-actions"><Link className="au-button gold" href={s.url}>{tr(s.cta)}<ArrowUpRight size={16}/></Link><Link className="au-button glass" href="/explore/galleries/virtual-campus-tour"><Play size={14} fill="currentColor"/>{t("Virtual Tour","ভার্চুয়াল ভ্রমণ")}</Link></div></div>
 <div className="hero-bottom"><div className="slide-controls"><button onClick={()=>change(-1)} aria-label={t("Previous slide","আগের স্লাইড")}><ChevronLeft/></button><button onClick={()=>change(1)} aria-label={t("Next slide","পরের স্লাইড")}><ChevronRight/></button>
 <div className="slide-lines">{slides.map((slide,i)=><button key={slide.img} aria-label={t("Show slide ","স্লাইড ")+(i+1)} aria-current={index===i} onClick={()=>setIndex(i)}/>)}</div><span>{String(index+1).padStart(2,"0")} <b>/ 03</b></span></div>
 <span className="hero-place"><MapPin size={14}/>{tr(s.place)}</span></div></div></section>;
}
function Notices({items,copy}:{items:ContentItem[];copy:HomepageCopy}) {
 const {t,language}=useLanguage(),[n,setN]=useState(0),[paused,setPaused]=useState(false),[hovered,setHovered]=useState(false);
 const description=t(copy.description||"",copy.descriptionBn||copy.description||"");
 const item=items.length?items[n%items.length]:undefined;
 useEffect(()=>{
   if(paused || hovered || items.length<2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
   const interval=window.setInterval(()=>{if(!document.hidden)setN(index=>(index+1)%items.length);},12000);
   return ()=>window.clearInterval(interval);
 },[items.length,paused,hovered]);
 function advance(step:number){setPaused(true);setN(value=>(value+step+items.length)%items.length);}
 return <div className="notice-strip" onMouseEnter={()=>setHovered(true)} onMouseLeave={()=>setHovered(false)} onFocusCapture={()=>setHovered(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))setHovered(false);}}><div className="au-wrap notice-row"><span className="notice-label"><Megaphone size={17}/>{t(copy.heading||"Notice Board",copy.headingBn||copy.heading||"নোটিশ বোর্ড")}</span>
 <div aria-live={paused?"polite":"off"} className="notice-title">{item?<Link href={linkTo(item)}>{language==="bn"?item.meta.titleBn||item.title:item.title}</Link>:t("No published notices.","প্রকাশিত নোটিশ নেই।")}</div>
 {items.length>1&&<div className="notice-cycle"><button aria-label={paused?t("Resume notices","নোটিশ চালু করুন"):t("Pause notices","নোটিশ থামান")} onClick={()=>setPaused(!paused)}>{paused?<Play size={12}/>:<Pause size={12}/>}</button><button aria-label={t("Previous notice","আগের নোটিশ")} onClick={()=>advance(-1)}><ChevronLeft size={15}/></button><button aria-label={t("Next notice","পরের নোটিশ")} onClick={()=>advance(1)}><ChevronRight size={15}/></button></div>}
 <TextLink href="/explore/notices">{t("All notices","সব নোটিশ")}</TextLink></div>
 {description&&<p className="au-wrap section-summary">{description}</p>}</div>;
}
function Finder({copy}:{copy:HomepageCopy}){
 const {t}=useLanguage();
 return <section className="finder" id="program-finder"><div className="au-wrap finder-grid"><div><Kicker>{t("Academic discovery","একাডেমিক অনুসন্ধান")}</Kicker><h2>{t(copy.heading||"Find your program",copy.headingBn||copy.heading||"আপনার প্রোগ্রাম খুঁজুন")}</h2><p>{t(copy.description||"Explore a field of study that speaks to you.",copy.descriptionBn||copy.description||"আপনার আগ্রহের বিষয়টি আবিষ্কার করুন।")}</p></div>
 <form action="/explore/academics" className="finder-form"><input name="kind" value="program" type="hidden"/><label>{t("Study level","শিক্ষার স্তর")}<span className="finder-control"><GraduationCap/><select name="level" aria-label={t("Study level","শিক্ষার স্তর")} defaultValue=""><option value="">{t("All study levels","সকল স্তর")}</option><option value="Undergraduate">{t("Undergraduate","স্নাতক")}</option><option value="Postgraduate">{t("Postgraduate","স্নাতকোত্তর")}</option></select><ChevronDown size={15}/></span></label>
 <label>{t("Area of interest","আগ্রহের বিষয়")}<span className="finder-control"><Search/><input type="search" name="q" placeholder={t("e.g. Computer Science","যেমন কম্পিউটার সায়েন্স")}/></span></label><button className="au-button pine" type="submit">{t("Find Programs","প্রোগ্রাম খুঁজুন")}<ArrowRight size={17}/></button></form></div></section>;
}
function GroupHeading({kicker,title,href,more,description}:{kicker:string;title:string;href?:string;more?:string;description?:string}){
 return <div className="group-heading"><div><Kicker>{kicker}</Kicker><h2>{title}</h2>{description&&<p className="section-summary">{description}</p>}</div>{href&&more&&<TextLink href={href}>{more}</TextLink>}</div>;
}
function CustomSection({section}:{section:HomepageSection}) {
 const {t}=useLanguage();
 const image=publicImageSource(section.imageUrl);
 const heading=t(section.heading||"",section.headingBn||section.heading||"");
 const description=t(section.description||"",section.descriptionBn||section.description||"");
 return <section className={image?"au-about":"au-wrap editorial-section"} id={section.key} aria-labelledby={`${section.key}-title`}>
  <div className={image?"au-wrap about-grid":undefined}>
   {image&&<div className="about-frame"><Image src={image} alt={section.imageAlt||""} fill sizes="(max-width:680px) 90vw, 45vw" unoptimized={Boolean(mediaReference(image))}/></div>}
   <div><h2 id={`${section.key}-title`}>{heading}</h2>{description&&<p className="section-summary">{description}</p>}</div>
  </div>
 </section>;
}
export function Home({items,today}:{items:ContentItem[];today:string}){
 const {t,language}=useLanguage(),[film,setFilm]=useState(false);
 const {homepage,settings}=useSiteConfig();
 const of=(kind:string)=>items.filter(i=>i.kind===kind),get=(slug:string)=>items.find(i=>i.slug===slug);
 const title=(i:ContentItem)=>language==="bn"?i.meta.titleBn||i.title:i.title,desc=(i:ContentItem)=>language==="bn"?i.meta.descriptionBn||i.description:i.description;
 const notices=of("notice").sort(byDate),news=of("news").sort(byDate).slice(0,3),events=of("event").filter(i=>i.meta.date && i.meta.date>=today).sort((a,b)=>-byDate(a,b)),faculties=of("faculty"),departments=of("department").filter(i=>i.meta.section==="academics"),programs=of("program"),research=of("research");
 const date=(iso:string,options:Intl.DateTimeFormatOptions)=>new Date(iso+"T12:00:00Z").toLocaleDateString(language==="bn"?"bn-BD":"en-GB",{...options,timeZone:"UTC"});
 const testimonial=of("testimonial")[0],vice=get("vice-chancellors-message"),featured=events.find(e=>e.meta.featured==="true"),about=get("our-university"),intake=get("spring-intake");
 const upcoming=events.slice(0,3);
 if (featured && !upcoming.includes(featured)) upcoming[2]=featured;
 function list(arr:ContentItem[],href=linkTo){return arr.map(i=><Link key={i.id} className="editorial-row" href={href(i)}><span>{title(i)}</span><ArrowUpRight size={17}/></Link>);}
 const editorial=items.filter(item=>item.meta.homepage==="true");
 const configured=(key:DefaultHomepageKey):HomepageCopy=>homepage.find(section=>section.key===key)||{};
 function heading(key:DefaultHomepageKey,en:string,bn:string) {
  const copy=configured(key);
  return t(copy.heading||en,copy.headingBn||copy.heading||bn);
 }
 function description(key:DefaultHomepageKey,en="",bn="") {
  const copy=configured(key);
  return t(copy.description||en,copy.descriptionBn||copy.description||bn);
 }
 const intro=configured("about");
 const introImage=publicImageSource(intro.imageUrl);
 const campus=configured("campus");
 const campusImage=publicImageSource(campus.imageUrl);
 const sections:Record<DefaultHomepageKey,ReactNode>={
  hero:<HomeHero copy={configured("hero")}/>,
  notices:<Notices items={notices} copy={configured("notices")}/>,
  finder:<Finder copy={configured("finder")}/>,
  pathways:(
 <section className="au-wrap editorial-section pathways"><GroupHeading kicker={t("Explore Alderwick","আল্ডারউইক ঘুরে দেখুন")} title={heading("pathways","A university of possibilities","সম্ভাবনার বিশ্ববিদ্যালয়")} description={description("pathways")} href="/explore" more={t("University directory","বিশ্ববিদ্যালয় নির্দেশিকা")}/>
 <div className="story-grid">{[
 ["/explore/academics","library","Academics","শিক্ষা","Programs & faculties","প্রোগ্রাম ও অনুষদ"],["/explore/research","lab","Discovery","আবিষ্কার","Research & innovation","গবেষণা ও উদ্ভাবন"],["/explore/campus-life","community","Community","সম্প্রদায়","Life on campus","ক্যাম্পাস জীবন"]
 ].map(([href,img,en,bn,name,nameBn])=><Link className="path-card" key={href} href={href}><Image src={"/images/"+img+".webp"} fill sizes="(max-width:700px) 95vw, 33vw" alt=""/><div><small>{t(en,bn)}</small><h3>{t(name,nameBn)}</h3></div><span><ArrowUpRight size={19}/></span></Link>)}</div></section>
  ),
  about:(
 <section className="au-about"><div className="au-wrap about-grid"><div className="about-frame"><Image src={introImage||"/images/courtyard.webp"} unoptimized={Boolean(mediaReference(introImage))} alt={introImage?intro.imageAlt||"":t("Trees beside the courtyard's brick arcades","ইটের খিলান ও গাছঘেরা প্রাঙ্গণ")} fill sizes="(max-width:760px) 90vw, 45vw"/></div><div><Kicker>{t("About the university","বিশ্ববিদ্যালয় পরিচিতি")}</Kicker><h2>{heading("about","Learning at Alderwick","আল্ডারউইকে শিক্ষা")}</h2><p>{description("about",about?.description||"Explore the university and its learning community.",about?.meta.descriptionBn||"বিশ্ববিদ্যালয় ও শিক্ষার পরিবেশ ঘুরে দেখুন।")}</p>{list([get("learning-at-alderwick"),get("community-design-showcase"),vice,...of("partner").slice(0,1)].filter((v):v is ContentItem=>!!v))}<TextLink href="/explore/about">{t("About Alderwick","আল্ডারউইক সম্পর্কে")}</TextLink></div></div>
 <div className="au-wrap stats" aria-label={t("Published university directory statistics","প্রকাশিত বিশ্ববিদ্যালয় তথ্যের পরিসংখ্যান")}>{[[Landmark,faculties.length,t("Faculties","অনুষদ")],[GraduationCap,programs.length,t("Academic programs","একাডেমিক প্রোগ্রাম")],[FlaskConical,research.filter(i=>i.meta.category==="Research Centers").length,t("Research centers","গবেষণা কেন্দ্র")],[BookMarked,research.filter(i=>i.meta.category==="Academic Journals").length,t("Academic journals","একাডেমিক জার্নাল")]].map(([Icon,n,label])=>{const Mark=Icon as typeof Landmark;return <div key={String(label)}><Mark size={23}/><strong>{Number(n).toLocaleString(language==="bn"?"bn-BD":"en-US")}</strong><span>{String(label)}</span></div>;})}</div></section>
  ),
  news:(
 <section className="au-wrap editorial-section"><GroupHeading kicker={t("From the university","বিশ্ববিদ্যালয় থেকে")} title={heading("news","News & announcements","সংবাদ ও ঘোষণা")} description={description("news")} href="/explore/news" more={t("All university news","সব সংবাদ")}/>
 <div className="story-grid">{news.map(i=><Link className="news-card" href={linkTo(i)} key={i.id}><div className="news-image"><Image src={publicImageSource(i.meta.image)||"/images/campus.webp"} unoptimized={Boolean(mediaReference(i.meta.image))} alt={i.meta.imageAlt||""} fill sizes="(max-width:700px) 90vw, 32vw"/></div><small>{i.meta.category} <b>·</b> {i.meta.date&&date(i.meta.date,{day:"numeric",month:"short",year:"numeric"})}</small><h3>{title(i)}</h3><p>{desc(i)}</p></Link>)}</div>
 <div className="events-grid"><div><Kicker>{t("Notice board","নোটিশ বোর্ড")}</Kicker><h2>{t("Important announcements","গুরুত্বপূর্ণ ঘোষণা")}</h2>{list(notices.slice(0,3))}</div><div><Kicker>{t("University calendar","বিশ্ববিদ্যালয় ক্যালেন্ডার")}</Kicker><h2>{t("Upcoming events","আসন্ন অনুষ্ঠান")}</h2>{!upcoming.length&&<p>{t("No upcoming events are scheduled.","আসন্ন কোনো অনুষ্ঠান নির্ধারিত নেই।")}</p>}{upcoming.map(i=><Link className="event-row" href={linkTo(i)} key={i.id}><span className="date-block">{i.meta.date?<><small>{date(i.meta.date,{month:"short"})}</small><b>{date(i.meta.date,{day:"numeric"})}</b></>:<CalendarDays/>}</span><span><strong>{title(i)}</strong><small>{[i.id===featured?.id?t("Featured event","বিশেষ অনুষ্ঠান"):"",i.meta.location].filter(Boolean).join(" · ")}</small></span><ArrowUpRight size={17}/></Link>)}</div></div></section>
  ),
  academic:(
 <section className="academic-band"><div className="au-wrap editorial-section"><GroupHeading kicker={t("Academic life","শিক্ষাঙ্গন")} title={heading("academic","Faculties & research","অনুষদ ও গবেষণা")} description={description("academic")}/><div className="academic-cols"><div><Landmark/><h3>{t("Faculties & departments","অনুষদ ও বিভাগ")}</h3>{list(faculties)}{list(departments,item=>"/departments/"+item.slug)}<TextLink href="/explore/academics?kind=program">{t("All academic programs","সব একাডেমিক প্রোগ্রাম")}</TextLink></div><div><Microscope/><h3>{t("Research & publications","গবেষণা ও প্রকাশনা")}</h3>{research.map(i=><Link key={i.id} className="editorial-row" href={linkTo(i)}><span><small>{i.meta.category}</small>{title(i)}</span><ArrowUpRight size={16}/></Link>)}</div></div></div></section>
  ),
  campus:(
 <section className="au-wrap editorial-section campus"><GroupHeading kicker={t("Beyond the classroom","শ্রেণিকক্ষের বাইরে")} title={heading("campus","The campus experience","ক্যাম্পাস জীবনের অভিজ্ঞতা")} description={description("campus")} href="/explore/campus-life" more={t("Campus & facilities","ক্যাম্পাস ও সুযোগ-সুবিধা")}/><div className="campus-grid"><button className="film-card" onClick={()=>setFilm(true)}><Image src={campusImage||"/images/community.webp"} unoptimized={Boolean(mediaReference(campusImage))} alt={campusImage?campus.imageAlt||"":""} fill sizes="(max-width:760px) 95vw, 50vw"/><span className="film-play"><Play size={22} fill="currentColor"/></span><strong>{t("Campus on film","চলচ্চিত্রে ক্যাম্পাস")}</strong></button><div className="campus-links">{[[Images,"Photo gallery","ফটো গ্যালারি","/explore/galleries/campus-in-pictures"],[Video,"Video gallery","ভিডিও গ্যালারি","/explore/galleries/campus-on-film"],[Compass,"Virtual campus tour","ভার্চুয়াল ক্যাম্পাস ভ্রমণ","/explore/galleries/virtual-campus-tour"],[UsersRound,"Alumni highlights","প্রাক্তন শিক্ষার্থীদের গল্প","/explore/alumni"],[Building2,"University leadership","বিশ্ববিদ্যালয় নেতৃত্ব","/explore/leadership"]].map(([Icon,en,bn,url])=>{const Mark=Icon as typeof Images;return <Link key={String(url)} href={String(url)}><Mark size={21}/>{t(String(en),String(bn))}<ArrowUpRight size={16}/></Link>;})}</div></div>{testimonial&&<blockquote><p>{desc(testimonial)}</p><cite>{t("Student voices · Fictional demo reflection","শিক্ষার্থীর কণ্ঠ · নমুনা অভিজ্ঞতা")}</cite></blockquote>}</section>
  ),
  admissions:(
 <section className="admissions-band">
  <div className="au-wrap">
   <div>
    <Kicker>{t("Admissions","ভর্তি")}</Kicker>
    <h2>{heading("admissions",intake?.title||"Explore admissions",intake?.meta.titleBn||"ভর্তি সম্পর্কে জানুন")}</h2>
    {(intake||description("admissions"))&&<p>{description("admissions",intake?.description,intake?.meta.descriptionBn)}</p>}
   </div>
   <div className="admissions-actions">
    <Link href={intake?linkTo(intake):"/explore/admissions"} className="au-button glass">{t("View admissions details","ভর্তির বিস্তারিত দেখুন")}</Link>
    <Link href="/apply" className="au-button gold">{t("Apply Online","অনলাইনে আবেদন")}<ArrowUpRight size={16}/></Link>
   </div>
  </div>
 </section>
  ),
  editorial:editorial.length>0?<section className="au-wrap editorial-section">
   <GroupHeading kicker={t("University features","বিশ্ববিদ্যালয়ের বিশেষ আয়োজন")} title={heading("editorial","Explore more","আরও দেখুন")} description={description("editorial")}/>
   {editorial.map(item=><Link key={item.id} className="editorial-row" href={linkTo(item)}>
    <span>{title(item)}<small>{desc(item)}</small></span><ArrowUpRight size={17}/>
   </Link>)}
  </section>:null,
 };
 return <main id="main-content" className="au-home">
 {!homepage.some(section=>section.key==="hero"&&section.visible)&&<h1 className="sr-only">{t(settings.name,settings.nameBn)}</h1>}
 {homepage.filter(section=>section.visible).map(section=>isDefaultHomepageKey(section.key)?
  <Fragment key={section.key}>{sections[section.key]}</Fragment>:<CustomSection key={section.key} section={section}/>)}
 {film&&<Modal title={t("Campus on film","চলচ্চিত্রে ক্যাম্পাস")} close={()=>setFilm(false)}><video className="campus-film" controls autoPlay muted playsInline poster="/images/courtyard.webp"><source src="/images/campus-film.mp4" type="video/mp4"/><track default kind="captions" srcLang="en" label="English" src="/images/campus-film.vtt"/></video></Modal>}</main>;
}
