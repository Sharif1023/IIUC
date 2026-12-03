import { cache } from "react";
import { getContent, listContent } from "@/server/content";
import type { PublicSeedItem } from "@/content/public-seed";

function enrichProgram(program: PublicSeedItem, details?: PublicSeedItem | null): PublicSeedItem {
  if (!details || details.kind !== "program-details" || details.meta.programSlug !== program.slug) return program;
  const companion = details.meta;
  const liveFields = program.meta;
  return {
    ...program,
    meta: { ...companion, ...liveFields, category: liveFields.category || companion.level },
  };
}

export const readPrograms = cache(async () => {
  const [programs, details] = await Promise.all([
    listContent({ kind: "program" }),
    listContent({ kind: "program-details", includeCompanions: true }),
  ]);
  const byProgram = new Map(details.map(detail => [detail.meta.programSlug, detail]));
  return programs.map(program => enrichProgram(program, byProgram.get(program.slug)));
});
export const readProgram = cache(async (slug: string) => {
  const [program, details] = await Promise.all([getContent(slug), getContent("details-" + slug)]);
  return program?.kind === "program" ? enrichProgram(program, details) : null;
});

export async function readAcademicItem(slug: string, kind: "faculty" | "department" | "person") {
  const item = await getContent(slug);
  return item?.kind === kind ? item : null;
}

export const readAcademicUpdates = cache(async () => {
  const groups = await Promise.all(["news", "notice", "event"].map(kind => listContent({ kind })));
  return groups.flat().sort((a, b) => (b.meta.date || "").localeCompare(a.meta.date || ""));
});
