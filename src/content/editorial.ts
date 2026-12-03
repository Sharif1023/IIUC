export const publicationStatuses = ["draft", "review", "approved", "scheduled", "published", "archived"] as const;
export type PublicationStatus = typeof publicationStatuses[number];

export type RichTextBlock =
  | { type: "paragraph" | "heading" | "quote"; text: string }
  | { type: "bulleted-list" | "ordered-list"; items: string[] };

export type PublicationSeo = { title?: string; description?: string; canonical?: string };

const localMedia = /^\/api\/media\/files\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

export function mediaReference(value?: string) {
  return value?.match(localMedia)?.[1].toLowerCase();
}

export function publicImagePath(value?: string) {
  return !!value && (/^\/images\/[\w.-]+$/.test(value) || !!mediaReference(value));
}
