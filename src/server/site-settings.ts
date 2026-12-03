import { randomUUID } from "node:crypto";
import { asc, eq, inArray } from "drizzle-orm";
import { defaultHomepage, defaultNavigation, defaultSettings, homepageImageAllowed, isCustomHomepageKey,
  isDefaultHomepageKey, maxHomepageSections, publicImageSource,
  publicSettings, type HomepageCopy, type HomepageSection, type NavigationLink, type NavigationMenu, type SiteSettings } from "@/content/site-settings";
import { database } from "./db";
import { field, HttpError } from "./http";
import { audit } from "./schema";
import { mediaReference } from "@/content/editorial";
import { mediaFiles } from "./schema-content";
import { homepageSections, navigationItems, universitySettings, websiteSettings } from "./schema-institution";

const configurationId="32d7fddf-4a37-4f44-8c5f-845cfc551ffd";
type SiteDb=Pick<Awaited<ReturnType<typeof database>>,"select">;
type SiteTransaction=Parameters<Parameters<Awaited<ReturnType<typeof database>>["transaction"]>[0]>[0];
const identityFields:ReadonlySet<string> = new Set([
  "name","nameBn","contactEmail","contactPhone","address","emailFrom","notificationsEnabled","maintenanceMessage",
]);
type RecordInput=Record<string,unknown>;
function object(input:unknown):RecordInput {
  if (!input || typeof input!=="object" || Array.isArray(input)) throw new HttpError(400,"Provide a settings object.");
  return input as RecordInput;
}

function webLink(value:string, local=true) {
  if (!value || /[\\\s\u0000-\u001f]/.test(value)) return false;
  if (local && value.startsWith("/") && !value.startsWith("//")) return true;
  try {const url=new URL(value);return url.protocol==="https:" && !url.username && !url.password;}
  catch {return false;}
}

const maxLength:Partial<Record<keyof SiteSettings,number>>={
  name:100,nameBn:100,description:500,descriptionBn:500,logoUrl:350,contactEmail:254,contactPhone:60,address:320,
  footerText:750,footerTextBn:750,emailFrom:254,maintenanceMessage:350,seoTitle:160,seoDescription:350,canonicalUrl:350,
};
export function validateSettings(body:RecordInput):Partial<SiteSettings> {
  const update:RecordInput={};
  for (const [rawKey,value] of Object.entries(body)) {
    if (!Object.hasOwn(defaultSettings,rawKey)) throw new HttpError(400,"Unknown setting.");
    const key=rawKey as keyof SiteSettings;
    if (key==="notificationsEnabled") {
      if (typeof value!=="boolean") throw new HttpError(400,"Choose a notification setting.");
      update[key]=value;
      continue;
    }
    if (key==="enabledLanguages") {
      if (!Array.isArray(value) || !value.length || value.length>2 || value.some(code=>code!=="en" && code!=="bn")) throw new HttpError(400,"Select English, Bengali or both.");
      update[key]=[...new Set(value)];
      continue;
    }
    const next=field(body,key,maxLength[key]||20,["name","nameBn","logoUrl","defaultLanguage","primaryColor","accentColor"].includes(key)?1:0);
    if (key==="logoUrl"&&!publicImageSource(next)) throw new HttpError(400,"Use a local image or an uploaded media URL.");
    if ((key==="primaryColor"||key==="accentColor")&&!/^#[0-9a-f]{6}$/i.test(next)) throw new HttpError(400,"Use a six-digit hexadecimal color.");
    if ((key==="emailFrom"||key==="contactEmail")&&next&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next)) throw new HttpError(400,"Enter a valid email address.");
    if (key==="canonicalUrl"&&next&&!webLink(next,false)) throw new HttpError(400,"Use an HTTPS canonical URL.");
    if (key==="defaultLanguage"&&next!=="en"&&next!=="bn") throw new HttpError(400,"Choose English or Bengali.");
    update[key]=next;
  }
  if (!Object.keys(update).length) throw new HttpError(400,"Provide a setting to update.");
  return update as Partial<SiteSettings>;
}

function mergedSettings(institution:Partial<SiteSettings>|undefined,website:Partial<SiteSettings>|undefined):SiteSettings {
  const keys = Object.keys(defaultSettings) as (keyof SiteSettings)[];
  return Object.fromEntries(keys.map(key=>[key,institution?.[key]??website?.[key]??defaultSettings[key]])) as SiteSettings;
}

export async function getSettings(reader?:SiteDb):Promise<SiteSettings> {
  const db=reader||await database();
  const [institution,website]=await Promise.all([
    db.select().from(universitySettings).where(eq(universitySettings.id,configurationId)),
    db.select().from(websiteSettings).where(eq(websiteSettings.id,configurationId)),
  ]);
  return mergedSettings(institution[0]?.value,website[0]?.value);
}

export async function updateSettings(actorId:string, input:RecordInput) {
  const update=validateSettings(input);
  return (await database()).transaction(async tx=>{
    const [institution]=await tx.select().from(universitySettings).where(eq(universitySettings.id,configurationId)).for("update");
    const [website]=await tx.select().from(websiteSettings).where(eq(websiteSettings.id,configurationId)).for("update");
    const combined={...mergedSettings(institution.value,website.value),...update};
    if (!combined.enabledLanguages.includes(combined.defaultLanguage)) throw new HttpError(400,"The default language must be enabled.");
    if (update.logoUrl) await assertManagedImage(tx,update.logoUrl);
    const internal=Object.fromEntries(Object.entries(combined).filter(([key])=>identityFields.has(key)));
    const external=Object.fromEntries(Object.entries(combined).filter(([key])=>!identityFields.has(key)));
    await tx.update(universitySettings).set({value:internal,updatedAt:new Date()}).where(eq(universitySettings.id,configurationId));
    await tx.update(websiteSettings).set({
      value:{...website.value,...external},updatedAt:new Date(),
    }).where(eq(websiteSettings.id,configurationId));
    await tx.insert(audit).values({id:randomUUID(),actorId,action:"settings.update",resourceId:configurationId});
    return combined;
  });
}

function validateLink(input:unknown):NavigationLink {
  const value=object(input);
  const href=field(value,"href",500);
  if (!webLink(href)) throw new HttpError(400,"Menu links must be local paths or use HTTPS.");
  const label=field(value,"label",100);
  return {label,labelBn:value.labelBn==null?label:field(value,"labelBn",100,0)||label,href};
}
function validateNavigation(input:unknown):NavigationMenu[] {
  if (!Array.isArray(input) || input.length>40) throw new HttpError(400,"Provide up to 40 navigation items.");
  const ids=new Set<string>();
  return input.map(raw=>{
    const menu=object(raw), link=validateLink(menu);
    const id=field(menu,"id",80);
    if (!/^[a-z0-9][a-z0-9-]*$/.test(id)||ids.has(id)) throw new HttpError(400,"Each navigation item needs a unique identifier.");
    ids.add(id);
    if (menu.location!=="main"&&menu.location!=="footer") throw new HttpError(400,"Select a navigation location.");
    const children=menu.children??[];
    if (!Array.isArray(children)||children.length>15) throw new HttpError(400,"A menu supports up to 15 links.");
    return { ...link,id,location:menu.location,children:children.map(validateLink) };
  });
}

export async function getNavigation() {
  const db=await database();
  const rows=await db.select().from(navigationItems).orderBy(asc(navigationItems.position));
  if (!rows.length) {
    const [settings]=await db.select({value:websiteSettings.value}).from(websiteSettings).where(eq(websiteSettings.id,configurationId));
    return settings?.value && Object.hasOwn(settings.value,"customNavigation") ? [] : defaultNavigation;
  }
  const link=({label,labelBn,href}:NavigationLink)=>({label,labelBn,href});
  return rows.filter(row=>!row.parentId).map(row=>({ ...link(row),id:row.id,location:row.location,
    children:rows.filter(child=>child.parentId===row.id).map(link) }));
}

export async function updateNavigation(actorId:string,input:unknown) {
  const menus=validateNavigation(input);
  await (await database()).transaction(async tx=>{
    const current=await tx.select().from(websiteSettings).where(eq(websiteSettings.id,configurationId)).for("update");
    await tx.delete(navigationItems);
    if (menus.length) {
      await tx.insert(navigationItems).values(menus.map(({id,location,label,labelBn,href},position)=>({id,location,label,labelBn,href,position})));
      const children=menus.flatMap(({id,location,children})=>children.map((child,position)=>({...child,id:id+"/"+position,location,parentId:id,position})));
      if (children.length) await tx.insert(navigationItems).values(children);
    }
    await tx.update(websiteSettings).set({value:{...current[0].value,customNavigation:true} as Partial<SiteSettings>,updatedAt:new Date()}).where(eq(websiteSettings.id,configurationId));
    await tx.insert(audit).values({id:randomUUID(),actorId,action:"navigation.update",resourceId:configurationId});
  });
  return menus;
}

export async function getHomepage(reader?:SiteDb):Promise<HomepageSection[]> {
  const rows=await (reader||await database()).select().from(homepageSections).orderBy(asc(homepageSections.position));
  const saved=new Map(rows.map(row=>[row.key,row]));
  const builtIn=defaultHomepage.map(fallback=>{
    const row=saved.get(fallback.key);
    return row?{...row.copy,key:fallback.key,visible:row.visible,position:row.position}:fallback;
  });
  const custom=rows.flatMap(({key,visible,position,copy}):HomepageSection[] =>
    isCustomHomepageKey(key) ? [{...copy,key,visible,position}] : []);
  return [...builtIn,...custom].sort((a,b)=>a.position-b.position);
}
export async function updateHomepage(actorId:string,input:unknown,remove:unknown) {
  if (!Array.isArray(input) || input.length > maxHomepageSections || !Array.isArray(remove) || remove.length > maxHomepageSections) {
    throw new HttpError(400,"Provide the homepage sections to update or remove.");
  }
  const removed=new Set(remove.map(key=>{
    if (typeof key !== "string" || !isCustomHomepageKey(key)) throw new HttpError(400,"Only custom homepage sections can be removed.");
    return key;
  }));
  if (!input.length && !removed.size) throw new HttpError(400,"Provide the homepage sections to update or remove.");
  const seen=new Set<string>(removed);
  const values=input.map(raw=>{
    const row=object(raw),key=field(row,"key",60);
    if ((!isDefaultHomepageKey(key) && !isCustomHomepageKey(key)) || seen.has(key)) {
      throw new HttpError(400,"Each homepage section needs a valid unique key.");
    }
    if (typeof row.visible!=="boolean"||typeof row.position!=="number"||!Number.isInteger(row.position)||row.position<0||row.position>=maxHomepageSections) {
      throw new HttpError(400,"Choose a visibility and valid order for each section.");
    }
    seen.add(key);
    const copy:HomepageCopy={};
    for (const name of ["heading","headingBn","description","descriptionBn","imageUrl","imageAlt"] as const) {
      if (!Object.hasOwn(row,name)) continue;
      const value=field(row,name,name.startsWith("description")?500:200,0);
      if (name==="imageUrl" && value && (!homepageImageAllowed(key)||!publicImageSource(value))) throw new HttpError(400,"Choose a supported homepage image location.");
      copy[name]=value;
    }
    return {key,visible:row.visible,position:row.position,copy};
  });
  return (await database()).transaction(async tx=>{
    await tx.select({id:websiteSettings.id}).from(websiteSettings).where(eq(websiteSettings.id,configurationId)).for("update");
    const current=await getHomepage(tx);
    const saved=new Map(current.map(section=>[section.key,section]));
    const positions=new Map(current.map(section=>[section.key,section.position]));
    for (const key of removed) positions.delete(key);
    for (const section of values) positions.set(section.key,section.position);
    if (new Set(positions.values()).size!==positions.size) throw new HttpError(400,"Each homepage section requires its own position.");
    if (removed.size) await tx.delete(homepageSections).where(inArray(homepageSections.key,[...removed]));
    for (const row of values) {
      if (row.copy.imageUrl) await assertManagedImage(tx,row.copy.imageUrl);
      const {heading,headingBn,description,descriptionBn,imageUrl,imageAlt}=saved.get(row.key) ?? {};
      const copy={heading,headingBn,description,descriptionBn,imageUrl,imageAlt,...row.copy};
      if (isCustomHomepageKey(row.key) && !copy.heading) throw new HttpError(400,"Enter a heading for each custom homepage section.");
      await tx.insert(homepageSections).values({...row,copy}).onConflictDoUpdate({
        target:homepageSections.key,set:{visible:row.visible,position:row.position,copy},
      });
    }
    await tx.insert(audit).values({id:randomUUID(),actorId,action:"homepage.update",resourceId:configurationId});
    return getHomepage(tx);
  });
}

export async function getPublicSite() {
  const [settings,menus,homepage]=await Promise.all([getSettings(),getNavigation(),getHomepage()]);
  return {settings:publicSettings(settings),menus,homepage:homepage.map(section=>section.visible?section:{
    key:section.key,visible:false,position:section.position,
  })};
}

async function assertManagedImage(tx:SiteTransaction,url:string) {
  const id=mediaReference(url);
  if (!id) return;
  const [media]=await tx.select({type:mediaFiles.type,deleted:mediaFiles.deleted}).from(mediaFiles).where(eq(mediaFiles.id,id)).for("share");
  if (!media||media.deleted||media.type!=="image") throw new HttpError(400,"Choose an active image in the media library.");
}

export async function isPublicSiteMedia(id:string,reader?:SiteDb) {
  const [settings,sections]=await Promise.all([getSettings(reader),getHomepage(reader)]);
  return mediaReference(settings.logoUrl)===id || sections.some(section=>
    section.visible&&homepageImageAllowed(section.key)&&mediaReference(section.imageUrl)===id);
}

