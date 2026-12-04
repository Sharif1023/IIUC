import { and, asc, eq, inArray } from "drizzle-orm";
import { isCalendarDate } from "@/content/public-archives";
import { departmentScheduleFields, parseDepartmentSchedule } from "@/content/department-schedule";
import { galleryImageLimit, mediaReference, publicImagePath, readGalleryImages, type PublicationSeo, type RichTextBlock } from "@/content/editorial";
import { isSection } from "@/components/explore/sections";
import type { database } from "./db";
import { field, HttpError, uuid } from "./http";
import { mediaFiles, publicationMedia, publicationRevisions } from "./schema-content";

type Connection = Awaited<ReturnType<typeof database>>;
export type CmsTransaction = Parameters<Parameters<Connection["transaction"]>[0]>[0];
export type PublicationSnapshot = Pick<typeof publicationRevisions.$inferInsert, "title" | "description" | "body" | "meta" | "richText" | "seo">;
const plainBlocks = new Set(["paragraph", "heading", "quote"]);
const reservedMetadata = new Set(["richText", "seoTitle", "seoDescription", "seoCanonical", "videoUrl"]);
const identifier = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function object(value: unknown, message: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new HttpError(400, message);
  return value as Record<string, unknown>;
}

export function publicationSlugAndKind(input: Record<string, unknown>) {
  const slug = field(input, "slug", 120);
  const kind = field(input, "kind", 60);
  if (!identifier.test(slug) || !identifier.test(kind)) throw new HttpError(400, "Use lowercase words with hyphens for the slug and kind.");
  return {slug, kind};
}

export function safeHttpsUrl(value: string) {
  if (!value.startsWith("https://") || /[\s\\\u0000-\u001f]/.test(value)) return false;
  try {
    const url = new URL(value);
    return !!url.hostname && !url.username && !url.password;
  } catch { return false; }
}

function metadata(input: unknown): Record<string, string> {
  const entries = Object.entries(object(input, "Provide the publication section."));
  if (entries.length > 40 || entries.some(([key, value]) => !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(key) ||
      typeof value !== "string" || value.length > 24000 || value.includes("\0") || !value.isWellFormed())) {
    throw new HttpError(400, "Content metadata must contain short text fields.");
  }
  const meta = Object.fromEntries(entries.filter(([key]) => !reservedMetadata.has(key))) as Record<string, string>;
  if (!isSection(meta.section)) throw new HttpError(400, "Select an existing public website section.");
  if (meta.image && !publicImagePath(meta.image)) throw new HttpError(400, "Select a local website image or a media library image.");
  if (meta.date && !isCalendarDate(meta.date)) throw new HttpError(400, "Use an ISO calendar date.");
  if (Object.values(departmentScheduleFields).some(field => meta[field] !== undefined && parseDepartmentSchedule(meta[field]) === null)) {
    throw new HttpError(400,"A department schedule accepts up to 40 JSON rows with a period, slot and activity in each row.");
  }
  if (meta.videoMediaId) uuid(meta.videoMediaId);
  if (meta.downloads) {
    try {
      const entries: unknown = JSON.parse(meta.downloads);
      if (!Array.isArray(entries) || entries.some(entry => {
        const item = object(entry, "Provide valid linked downloads.");
        return typeof item.href !== "string" || (!mediaReference(item.href) && !/^\/documents\/(?:[\w-]+\/)*[\w.-]+$/.test(item.href));
      })) throw new HttpError(400, "Use documents from the media library or approved local documents.");
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new HttpError(400, "Provide valid linked downloads.");
    }
  }
  if (meta.galleryImages!==undefined) {
    const images=readGalleryImages(meta.galleryImages);
    if (!images) throw new HttpError(400, `Use at most ${galleryImageLimit} distinct local or library images with alternative text.`);
    meta.galleryImages=JSON.stringify(images);
  }
  return meta;
}

function richBlocks(value: unknown): RichTextBlock[] {
  if (!Array.isArray(value) || value.length > 100) throw new HttpError(400, "Provide at most 100 rich text blocks.");
  const blocks = value.map<RichTextBlock>(block => {
    const data = object(block, "Provide valid rich text blocks.");
    const type = data.type;
    if (type === "bulleted-list" || type === "ordered-list") {
      if (!Array.isArray(data.items) || !data.items.length || data.items.length > 40) throw new HttpError(400, "Provide between 1 and 40 list entries.");
      return {type, items:data.items.map(text => field({text}, "text", 3000))};
    }
    if (typeof type !== "string" || !plainBlocks.has(type)) throw new HttpError(400, "Choose a supported rich text block.");
    return {type: type as "paragraph" | "heading" | "quote", text:field(data, "text", 6000)};
  });
  const total = blocks.reduce((length, block) => length + ("text" in block ? block.text.length : block.items.join("").length), 0);
  if (total > 24000) throw new HttpError(400, "Rich text must contain at most 24,000 characters.");
  return blocks;
}

function seoSettings(value: unknown): PublicationSeo {
  const input = object(value, "Provide valid search metadata.");
  const title = input.title === undefined ? undefined : field(input, "title", 160, 0);
  const description = input.description === undefined ? undefined : field(input, "description", 320, 0);
  const canonical = input.canonical === undefined ? undefined : field(input, "canonical", 512, 0);
  if (canonical && !safeHttpsUrl(canonical) && !/^\/(?!\/)[^\s\\]*$/.test(canonical)) {
    throw new HttpError(400, "Use an HTTPS canonical URL or an absolute site path.");
  }
  return { ...(title && {title}), ...(description && {description}), ...(canonical && {canonical}) };
}

export function validatedSnapshot(input: Record<string, unknown>, previous?: PublicationSnapshot): PublicationSnapshot {
  return {
    title:field(input, "title", 160),
    description:field(input, "description", 500),
    body:field(input, "body", 24000),
    meta:metadata(input.meta),
    richText: input.richText === undefined ? previous?.richText ?? [] : richBlocks(input.richText),
    seo: input.seo === undefined ? previous?.seo ?? {} : seoSettings(input.seo),
  };
}

type MediaUse = { id: string; type: typeof mediaFiles.$inferSelect.type };

export async function attachRevisionMedia(tx: CmsTransaction, contentId: string, revision: number, meta: Record<string, string>) {
  const uses: MediaUse[] = [];
  const image = mediaReference(meta.image);
  if (image) uses.push({id:image, type:"image"});
  for (const image of readGalleryImages(meta.galleryImages)||[]) {
    const id=mediaReference(image.src);
    if (id) uses.push({id,type:"image"});
  }
  if (meta.videoMediaId) uses.push({id:meta.videoMediaId.toLowerCase(), type:"video"});
  if (meta.downloads) {
    const docs = JSON.parse(meta.downloads) as {href:string}[];
    for (const doc of docs) {
      const id = mediaReference(doc.href);
      if (id) uses.push({id, type:"document"});
    }
  }
  const ids = [...new Set(uses.map(use=>use.id))];
  if (!ids.length) return;
  const files = await tx.select({ id:mediaFiles.id, type:mediaFiles.type }).from(mediaFiles)
    .where(and(eq(mediaFiles.deleted, false), inArray(mediaFiles.id, ids))).orderBy(asc(mediaFiles.id)).for("share");
  if (uses.some(use => !files.some(file => file.id === use.id && file.type === use.type))) {
    throw new HttpError(400, "Choose available media of the matching type.");
  }
  await tx.insert(publicationMedia).values(ids.map(mediaId=>({contentId,revision,mediaId})));
}

export async function liveSnapshot(tx: CmsTransaction, revision: PublicationSnapshot) {
  const {richText, seo, meta, ...body} = revision;
  const active = {...meta};
  if (richText.length) active.richText = JSON.stringify(richText);
  if (seo.title) active.seoTitle = seo.title;
  if (seo.description) active.seoDescription = seo.description;
  if (seo.canonical) active.seoCanonical = seo.canonical;
  if (active.videoMediaId) {
    const [video] = await tx.select({url:mediaFiles.videoUrl}).from(mediaFiles).where(eq(mediaFiles.id,active.videoMediaId));
    if (video?.url) active.videoUrl = video.url;
  }
  return {...body, meta:active};
}

