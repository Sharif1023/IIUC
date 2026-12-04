import { and, asc, eq, inArray, ne, or, sql } from "drizzle-orm";
import { database } from "./db";
import { content } from "./schema";
import { synchronizePublicationSchedule } from "./cms-schedule";
export type { ContentItem } from "./schema";
const directoryContactSlugs = ["contact-us", "admissions-office-contacts", "library-contact", "iqac-officials", "transport-contact"];

export async function listContent(filters: {kind?:string;section?:string;includeCompanions?:boolean;officesOnly?:boolean} = {}) {
  await synchronizePublicationSchedule();
  const conditions = [eq(content.published,true)];
  if (filters.kind) conditions.push(eq(content.kind,filters.kind));
  if (filters.section) conditions.push(sql`${content.meta}->>'section' = ${filters.section}`);
  if (!filters.includeCompanions) conditions.push(ne(content.kind,"program-details"));
  if (filters.officesOnly) conditions.push(or(
    eq(content.kind,"office"),
    and(eq(content.kind,"article"),sql`${content.meta}->>'section' = 'administration'`,
      inArray(sql<string>`lower(${content.meta}->>'category')`,["divisions and offices","divisions","offices"])),
    and(inArray(content.kind,["article","service"]),inArray(content.slug,directoryContactSlugs)),
  )!);
  return (await database()).select().from(content).where(and(...conditions)).orderBy(asc(content.title));
}

export async function listHomepageContent() {
  await synchronizePublicationSchedule();
  const kinds = ["notice","news","event","faculty","department","program","research","testimonial","partner"];
  const slugs = ["learning-at-alderwick","community-design-showcase","vice-chancellors-message","our-university","spring-intake"];
  const items = await (await database()).select({
    id:content.id, slug:content.slug, kind:content.kind, title:content.title,
    description:content.description, meta:content.meta,
  }).from(content).where(and(eq(content.published,true),or(inArray(content.kind,kinds),inArray(content.slug,slugs),sql`${content.meta}->>'homepage' = 'true'`)))
    .orderBy(asc(content.title));
  const homepageKeys = ["section","titleBn","descriptionBn","category","date","featured","location","image","imageAlt","homepage"];
  return items.map(item=>({...item,meta:Object.fromEntries(homepageKeys.flatMap(key=>item.meta[key]?[[key,item.meta[key]]]:[]))}));
}
export async function getContent(slug:string) {
  await synchronizePublicationSchedule();
  const [item] = await (await database()).select().from(content).where(and(eq(content.published,true),eq(content.slug,slug))).limit(1);
  return item || null;
}
