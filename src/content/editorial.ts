export const publicationStatuses = ["draft", "review", "approved", "scheduled", "published", "archived"] as const;
export type PublicationStatus = typeof publicationStatuses[number];

export type RichTextBlock =
  | { type: "paragraph" | "heading" | "quote"; text: string }
  | { type: "bulleted-list" | "ordered-list"; items: string[] };

export type PublicationSeo = { title?: string; description?: string; canonical?: string };
export type GalleryImage = { src: string; alt: string; altBn?: string };
export const galleryImageLimit = 24;

const localMedia = /^\/api\/media\/files\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

export function mediaReference(value?: string) {
  return value?.match(localMedia)?.[1].toLowerCase();
}

export function publicImagePath(value?: string) {
  return !!value && (/^\/images\/[\w.-]+$/.test(value) || !!mediaReference(value));
}

export function readGalleryImages(raw?: string): GalleryImage[] | null {
  if (raw===undefined) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value) || value.length>galleryImageLimit) return null;
    const images: GalleryImage[]=[];
    for (const entry of value) {
      if (!entry || typeof entry.src!=="string" || !publicImagePath(entry.src) ||
          typeof entry.alt!=="string" || !entry.alt.trim() || entry.alt.length>240 ||
          !entry.alt.isWellFormed() || /[\u0000-\u001f\u007f]/.test(entry.alt) ||
          (entry.altBn!==undefined && (typeof entry.altBn!=="string" || entry.altBn.length>240 ||
            !entry.altBn.isWellFormed() || /[\u0000-\u001f\u007f]/.test(entry.altBn)))) return null;
      const mediaId=mediaReference(entry.src);
      const src=mediaId?"/api/media/files/"+mediaId:entry.src;
      if (images.some(image=>image.src===src)) return null;
      images.push({src,alt:entry.alt.trim(),...(entry.altBn?.trim()&&{altBn:entry.altBn.trim()})});
    }
    return images;
  } catch {return null;}
}
