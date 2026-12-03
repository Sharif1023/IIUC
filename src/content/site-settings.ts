export type LanguageCode = "en" | "bn";
export type SiteSettings = {
  name:string; nameBn:string; description:string; descriptionBn:string; logoUrl:string;
  primaryColor:string; accentColor:string; defaultLanguage:LanguageCode; enabledLanguages:LanguageCode[];
  contactEmail:string; contactPhone:string; address:string; footerText:string; footerTextBn:string;
  emailFrom:string; notificationsEnabled:boolean; maintenanceMessage:string;
  seoTitle:string; seoDescription:string; canonicalUrl:string;
};

export const defaultSettings:SiteSettings = {
  name:"Alderwick University", nameBn:"আল্ডারউইক বিশ্ববিদ্যালয়",
  description:"Explore academics, research and campus life at Alderwick University, a demonstration university and integrated ERP.",
  descriptionBn:"একটি নমুনা বিশ্ববিদ্যালয়ের শিক্ষা, গবেষণা ও ক্যাম্পাস জীবন দেখুন।",
  logoUrl:"/crest.svg", primaryColor:"#173e32", accentColor:"#f0c66a",
  defaultLanguage:"en", enabledLanguages:["en","bn"], contactEmail:"", contactPhone:"", address:"",
  footerText:"A fictional university built for an integrated university website and ERP thesis. Institutional content and campus images are illustrative.",
  footerTextBn:"বিশ্ববিদ্যালয় ও ইআরপি থিসিসের জন্য নির্মিত একটি কাল্পনিক বিশ্ববিদ্যালয়। তথ্য ও চিত্র উদাহরণমূলক।",
  emailFrom:"", notificationsEnabled:true, maintenanceMessage:"", seoTitle:"", seoDescription:"", canonicalUrl:"",
};

export type NavigationLink = { label:string; labelBn:string; href:string };
export type NavigationMenu = NavigationLink & { id:string; location:"main"|"footer"; children:NavigationLink[] };
const main = (id:string,label:string,labelBn:string,links:string[][]):NavigationMenu => ({
  id,label,labelBn,href:"/explore/"+id,location:"main",
  children:links.map(([en,bn,path])=>({label:en,labelBn:bn,href:path.startsWith("/")?path:"/explore/"+path})),
});

export const defaultNavigation:NavigationMenu[] = [
  main("about","About","পরিচিতি",[
    ["University overview","বিশ্ববিদ্যালয় পরিচিতি","about"],["Administration","প্রশাসন","administration"],
    ["University leadership","বিশ্ববিদ্যালয় নেতৃত্ব","leadership"],["International collaboration","আন্তর্জাতিক সহযোগিতা","international"],
    ["Contact directory","যোগাযোগ","contact"],
  ]),
  main("academics","Academics","শিক্ষা",[
    ["Academic directory","একাডেমিক নির্দেশিকা","academics"],["Program finder","প্রোগ্রাম অনুসন্ধান","/programs"],
    ["Faculties","অনুষদ","/faculties"],["Departments","বিভাগ","/departments"],
    ["Faculty and staff directory","শিক্ষক ও কর্মী নির্দেশিকা","/people"],
    ["Research & innovation","গবেষণা ও উদ্ভাবন","research"],["Academic notices","একাডেমিক নোটিশ","notices"],
  ]),
  main("admissions","Admissions","ভর্তি",[
    ["Admissions guide","ভর্তির নির্দেশিকা","admissions"],["Find a program","প্রোগ্রাম খুঁজুন","/programs"],["Apply online","অনলাইনে আবেদন","/apply"],
  ]),
  main("research","Research","গবেষণা",[
    ["Research directory","গবেষণা নির্দেশিকা","research"],["International collaboration","আন্তর্জাতিক সহযোগিতা","international"],
    ["Conferences & events","সম্মেলন ও অনুষ্ঠান","events"],
  ]),
  main("campus-life","Campus Life","ক্যাম্পাস জীবন",[
    ["Life at Alderwick","ক্যাম্পাস জীবন","campus-life"],["Campus galleries","ক্যাম্পাস গ্যালারি","galleries"],
    ["Alumni community","প্রাক্তন শিক্ষার্থী","alumni"],["University news","বিশ্ববিদ্যালয় সংবাদ","news"],
    ["Events calendar","অনুষ্ঠানপঞ্জি","events"],["Campus map","ক্যাম্পাস মানচিত্র","services/campus-location"],
  ]),
  main("services","Resources","সম্পদ",[
    ["Central library","কেন্দ্রীয় গ্রন্থাগার","library"],["IQAC","আইকিউএসি","iqac"],["Transport","পরিবহন","transport"],
    ["Careers","কর্মসংস্থান","careers"],["Certificate verification","সনদ যাচাই","services/certificate-verification"],
    ["Sitemap","সাইটম্যাপ","services/sitemap"],
  ]),
  ...[
    ["notice","Notice board","নোটিশ বোর্ড","/explore/notices"],["events","Events calendar","অনুষ্ঠানপঞ্জি","/explore/events"],
    ["contact","Contact directory","যোগাযোগ","/explore/contact"],["portal","University portals","বিশ্ববিদ্যালয় পোর্টাল","/portal"],
    ["sitemap","Sitemap","সাইটম্যাপ","/explore/services/sitemap"],["privacy","Privacy policy","গোপনীয়তা নীতি","/explore/services/privacy-policy"],
    ["terms","Terms and conditions","ব্যবহারের শর্তাবলি","/explore/services/terms-and-conditions"],
    ["accessibility","Accessibility","প্রবেশগম্যতা","/explore/services/accessibility-statement"],
  ].map(([key,label,labelBn,href]):NavigationMenu=>({id:"footer-"+key,label,labelBn,href,location:"footer",children:[]})),
];

export const homepageLabels = {
  hero:"Hero carousel",notices:"Notice board",finder:"Program finder",pathways:"University pathways",
  about:"University introduction",news:"News and events",academic:"Faculties and research",
  campus:"Campus experience",editorial:"Additional published features",admissions:"Admissions call to action",
} as const;
export type DefaultHomepageKey = keyof typeof homepageLabels;
export type CustomHomepageKey = `custom-${string}`;
export const maxHomepageSections = 24;

export function isDefaultHomepageKey(key: string): key is DefaultHomepageKey {
  return Object.hasOwn(homepageLabels,key);
}

export function isCustomHomepageKey(key: string): key is CustomHomepageKey {
  return /^custom-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(key);
}

export function homepageImageAllowed(key: string) {
  return isCustomHomepageKey(key) || key === "hero" || key === "about" || key === "campus";
}

export type HomepageCopy = {
  heading?:string; headingBn?:string; description?:string; descriptionBn?:string;
  imageUrl?:string; imageAlt?:string;
};
export type HomepageSection = HomepageCopy & { key:DefaultHomepageKey|CustomHomepageKey; visible:boolean; position:number };
export const defaultHomepage:HomepageSection[] = (Object.keys(homepageLabels) as DefaultHomepageKey[])
  .map((key,position)=>({ key,visible:true,position }));

export type PublicSiteSettings = Omit<SiteSettings,"emailFrom"|"notificationsEnabled">;
export type PublicSite = { settings:PublicSiteSettings; menus:NavigationMenu[]; homepage:HomepageSection[] };
export function publicSettings(settings:SiteSettings):PublicSiteSettings {
  const { emailFrom, notificationsEnabled, ...website } = settings;
  void emailFrom;
  void notificationsEnabled;
  return website;
}

export function publicImageSource(url: string | undefined) {
  return url === "/crest.svg" || publicImagePath(url) ? url : undefined;
}

import { publicImagePath } from "./editorial";

