"use client";
import Link from "next/link";
import Image from "next/image";
import {useEffect,useId,useRef,useState,type FormEvent,type KeyboardEvent} from "react";
import {ArrowUpRight,BookOpen,Check,ChevronDown,Globe2,GraduationCap,Landmark,LogIn,Mail,Menu,Search,Users,X} from "lucide-react";
import {useLanguage} from "./Language";
import {Modal} from "./Modal";
import {ShareLinks} from "./ShareLinks";
import {useSiteConfig} from "./SiteConfig";

export function Brand(){
 const {t}=useLanguage(),{settings}=useSiteConfig();
 const name=t(settings.name,settings.nameBn);
 const suffix=name.endsWith(" University")?"UNIVERSITY":"";
 const brand=suffix?name.slice(0,-11):name;
 return <Link href="/" className="au-brand" aria-label={t(settings.name+" home",settings.nameBn+" প্রচ্ছদ")}>
 <Image src={settings.logoUrl} alt="" width={43} height={50} unoptimized/>
 <span>{brand}{suffix&&<small>{suffix}</small>}</span></Link>;
}
type Result={id:string;title:string;href:string;type:string};
function SiteSearch({close}:{close:()=>void}) {
 const {t,language}=useLanguage(),[q,setQ]=useState(""),[results,setResults]=useState<Result[]>([]),[state,setState]=useState("idle");
 const menus=useSiteConfig().menus.filter(menu=>menu.location==="main");
 useEffect(()=>{
  if(!q.trim())return;
  const controller=new AbortController();
  const timer=setTimeout(async()=>{
   try{const res=await fetch("/api/search?"+new URLSearchParams({q,lang:language}),{signal:controller.signal});if(!res.ok)throw new Error();
    const data=await res.json();if(!controller.signal.aborted){setResults(data.results);setState("done");}}
   catch{if(!controller.signal.aborted)setState("error");}
  },150);
  return ()=>{clearTimeout(timer);controller.abort();};
 },[q,language]);
 return <Modal title={t("Search Alderwick","আল্ডারউইক অনুসন্ধান")} close={close}><label className="au-search-field"><Search size={20}/><input data-modal-focus type="search" value={q} onChange={e=>{setQ(e.target.value);setState("loading");}} placeholder={t("Search programs, news and resources","প্রোগ্রাম, সংবাদ ও তথ্য খুঁজুন")} aria-label={t("Search terms","অনুসন্ধানের শব্দ")}/></label>
  {!q.trim()?<div className="search-links">{menus.map(menu=><Link onClick={close} key={menu.id} href={menu.href}>{t(menu.label,menu.labelBn)}<ArrowUpRight size={16}/></Link>)}</div>:<div aria-live="polite" className="search-links">{state==="loading"?<p>{t("Searching…","খোঁজা হচ্ছে…")}</p>:state==="error"?<p>{t("Search is unavailable. Please try again.","আবার চেষ্টা করুন।")}</p>:results.length?results.map(r=><Link key={r.id} href={r.href} onClick={close}><span><small>{r.type}</small>{r.title}</span><ArrowUpRight size={16}/></Link>):<p>{t("No matching results.","কোনো ফলাফল পাওয়া যায়নি।")}</p>}</div>}
 </Modal>;
}
export function PublicHeader(){
 const {t,language,setLanguage}=useLanguage(),[active,setActive]=useState<number|null>(null),[mobile,setMobile]=useState(false),[search,setSearch]=useState(false);
 const {settings,menus}=useSiteConfig();
 const sections=menus.filter(menu=>menu.location==="main");
 const root=useRef<HTMLElement>(null);
 const trigger=useRef<HTMLButtonElement|null>(null);
 const mobileTrigger=useRef<HTMLButtonElement>(null);
 function reset(){setActive(null);setMobile(false);}
 useEffect(()=>{
  function outside(e:PointerEvent){if(!root.current?.contains(e.target as Node))reset();}
  const narrow=window.matchMedia("(max-width: 925px)");
  document.addEventListener("pointerdown",outside);
  narrow.addEventListener("change",reset);
  return ()=>{document.removeEventListener("pointerdown",outside);narrow.removeEventListener("change",reset);};
 },[]);
 function escape(event:KeyboardEvent<HTMLElement>) {
  if (event.key!=="Escape" || search || (!mobile && active===null)) return;
  event.preventDefault();
  (mobile?mobileTrigger.current:trigger.current)?.focus();
  reset();
 }
 return <header className="au-header" ref={root} data-menu-density={sections.length>6?"wide":"usual"} onKeyDown={escape}
  onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))reset();}}>
 <a className="skip-link" href="#main-content">{t("Skip to content","মূল বিষয়বস্তুতে যান")}</a>
 <div className="utility"><div className="au-wrap utility-inner"><span className="utility-id"><Landmark size={14}/>{t("University ERP","ইউনিভার্সিটি ইআরপি")}</span><div className="utility-links">
 <Link href="/portal?role=student"><GraduationCap/>{t("Student Portal","শিক্ষার্থী পোর্টাল")}</Link><Link href="/portal?role=teacher"><BookOpen/>{t("Faculty Portal","শিক্ষক পোর্টাল")}</Link><Link href="/portal?role=admin"><Users/>{t("Staff Portal","কর্মী পোর্টাল")}</Link>
 {settings.enabledLanguages.length>1&&<button onClick={()=>setLanguage(language==="en"?"bn":"en")} aria-label={language==="en"?"Switch language to Bengali":"Switch language to English"}><Globe2/>{language==="en"?"EN":"বাংলা"}<ChevronDown size={12}/></button>}</div></div></div>
 {settings.maintenanceMessage&&<div className="au-maintenance" role="status"><div className="au-wrap">{settings.maintenanceMessage}</div></div>}
 <div className="au-wrap mainbar"><Brand/>
 <nav aria-label={t("Main navigation","প্রধান নেভিগেশন")} className="desktop-nav">
  {sections.map((section,index)=>{
   const expanded=active===index&&!mobile;
   const panelId="public-nav-"+section.id;
   if(!section.children.length) return <Link key={section.id} href={section.href} className="desktop-nav-link">{t(section.label,section.labelBn)}</Link>;
   return <div key={section.id} onBlur={event=>{
    if(!event.currentTarget.contains(event.relatedTarget))setActive(value=>value===index?null:value);
   }}>
    <button type="button" aria-controls={expanded?panelId:undefined} aria-expanded={expanded}
      onClick={event=>{trigger.current=event.currentTarget;setActive(value=>value===index?null:index);}}>
      {t(section.label,section.labelBn)}<ChevronDown size={13}/>
    </button>
    {expanded&&<div id={panelId} className="mega"><div className="au-wrap mega-inner">
     <div><span className="au-kicker">{t("Explore Alderwick","আল্ডারউইক ঘুরে দেখুন")}</span><p className="mega-title">{t(section.label,section.labelBn)}</p></div>
     <div className="mega-links">{section.children.map(({label,labelBn,href})=><Link key={label+href} href={href} onClick={reset}>{t(label,labelBn)}<ArrowUpRight size={16}/></Link>)}</div>
    </div></div>}
   </div>;
  })}
 </nav>
 <div className="header-actions"><button className="site-search" aria-label={t("Search website","ওয়েবসাইট অনুসন্ধান")} onClick={()=>{reset();setSearch(true);}}><Search size={20}/></button><Link className="au-button pine header-apply" href="/apply">{t("Apply Online","আবেদন করুন")}<ArrowUpRight size={16}/></Link><button ref={mobileTrigger} className="mobile-toggle icon-btn" aria-label={t("Toggle navigation","মেনু খুলুন")} aria-controls={mobile?"public-mobile-navigation":undefined} aria-expanded={mobile} onClick={()=>{setMobile(!mobile);setActive(null);}}>{mobile?<X/>:<Menu/>}</button></div></div>
 {mobile&&<nav id="public-mobile-navigation" className="mobile-nav" aria-label={t("Mobile navigation","মোবাইল নেভিগেশন")}>{sections.map((menu,index)=><div key={menu.id}>{menu.children.length?<><button onClick={()=>setActive(active===index?null:index)} aria-expanded={active===index}>{t(menu.label,menu.labelBn)}<ChevronDown size={16}/></button>{active===index&&menu.children.map(({label,labelBn,href})=><Link key={label+href} href={href} onClick={reset}>{t(label,labelBn)}</Link>)}</>:<Link href={menu.href} onClick={reset}>{t(menu.label,menu.labelBn)}</Link>}</div>)}<Link href="/portal" onClick={reset}><LogIn size={16}/>{t("University portals","বিশ্ববিদ্যালয় পোর্টাল")}</Link><Link href="/apply" onClick={reset}>{t("Apply Online","আবেদন করুন")}</Link></nav>}
 {search&&<SiteSearch close={()=>setSearch(false)}/>}</header>;
}
export function Newsletter(){
 const {t}=useLanguage(),[state,setState]=useState("idle");
 const emailId=useId();
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget;const email=new FormData(form).get("email");setState("sending");try{const r=await fetch("/api/newsletter",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email})});if(!r.ok)throw new Error();form.reset();setState("success");}catch{setState("error");}}
 return <div className="newsletter"><Mail size={21}/><h3>{t("University newsletter","বিশ্ববিদ্যালয় নিউজলেটার")}</h3><form onSubmit={submit}><label className="sr-only" htmlFor={emailId}>{t("Email address","ইমেইল")}</label><input id={emailId} name="email" type="email" required placeholder={t("Your email address","আপনার ইমেইল")}/><button disabled={state==="sending"} aria-label={t("Subscribe","সাবস্ক্রাইব করুন")}>{state==="success"?<Check/>:<ArrowUpRight/>}</button></form><span role="status">{state==="success"?t("Subscription saved.","সাবস্ক্রিপশন সংরক্ষিত হয়েছে।"):state==="error"?t("Please try again.","আবার চেষ্টা করুন।"):state==="sending"?t("Saving…","সংরক্ষণ হচ্ছে…"):""}</span></div>;
}
export function PublicFooter(){
 const {t}=useLanguage(),{settings,menus}=useSiteConfig();
 const mainMenus=menus.filter(menu=>menu.location==="main");
 const footerMenus=menus.filter(menu=>menu.location==="footer");
 return <footer className="au-footer"><div className="au-wrap"><div className="footer-grid"><div>
  <Brand/><p>{t(settings.footerText,settings.footerTextBn||settings.footerText)}</p>
  {settings.address&&<p>{settings.address}</p>}
  {settings.contactEmail&&<a href={"mailto:"+settings.contactEmail}>{settings.contactEmail}</a>}
  {settings.contactPhone&&<p>{settings.contactPhone}</p>}
 </div>
 <div><h3>{t("Explore","অন্বেষণ")}</h3>{mainMenus.map(menu=><Link key={menu.id} href={menu.href}>{t(menu.label,menu.labelBn)}</Link>)}</div>
 <div><h3>{t("Quick links","দ্রুত লিংক")}</h3>{footerMenus.flatMap(menu=>[menu,...menu.children]).map((link,index)=>
 <Link key={link.href+index} href={link.href}>{t(link.label,link.labelBn)}</Link>)}</div><Newsletter/></div>
 <div className="footer-bottom"><span>© {t(settings.name,settings.nameBn)} · {t("Thesis demonstration","থিসিস প্রদর্শনী")}</span><ShareLinks/></div></div></footer>;
}
