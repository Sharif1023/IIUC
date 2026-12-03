import { listContent } from "@/server/content";
import type { PublicSeedItem } from "@/content/public-seed";
import { readPrograms } from "./catalog-server";
import { AcademicDirectoryPage, type DirectoryFilters, type FilterOptions } from "./Directory";
import { academicDirectories, matchTrack, readQuery, type AcademicDirectory, type AcademicQuery, type ProgramTrack } from "./catalog";

const fieldsByDirectory = {
  faculties: [],
  departments: ["faculty"],
  people: ["department", "faculty", "category"],
  programs: ["level", "faculty", "department", "award", "delivery"],
} as const;

function durationMonths(duration?: string) {
  const match = duration?.match(/^(\d+(?:\.\d+)?)\s*(year|month|term)/i);
  if (!match) return Infinity;
  const multiplier = { year: 12, month: 1, term: 4 }[match[2].toLowerCase()] || 1;
  return Number(match[1]) * multiplier;
}
function compareMetric(a: number, b: number) {
  return a === b ? 0 : a > b ? 1 : -1;
}
function byName(a: PublicSeedItem, b: PublicSeedItem) {
  return a.title.localeCompare(b.title);
}

export async function renderDirectory(directory: AcademicDirectory, query: AcademicQuery, track?: ProgramTrack) {
  const candidates = directory === "programs" ? await readPrograms() : await listContent({ kind: academicDirectories[directory].kind });
  const available = track ? candidates.filter(item => matchTrack(item, track)) : candidates;
  const fields = fieldsByDirectory[directory];
  const filters: DirectoryFilters = {};
  const options: FilterOptions = {};
  for (const field of fields) {
    const value = readQuery(query, field);
    if (value) filters[field] = value;
    const values = new Map<string, string>();
    for (const item of available) {
      const key = item.meta[field];
      if (key) values.set(key, field === "department" ? item.meta.departmentName || key : key);
    }
    options[field] = Array.from(values, ([value, label]) => ({ value, label })).sort((a,b) => a.label.localeCompare(b.label));
  }

  const search = readQuery(query, "q");
  const sort = readQuery(query, "sort");
  if (search) filters.q = search;
  if (directory === "programs" && ["duration","credits"].includes(sort)) filters.sort = sort;
  const words = search.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const filtered = available.filter(item => {
    const text = [item.title, item.description, item.body, item.meta.titleBn, item.meta.descriptionBn, item.meta.departmentName, item.meta.faculty, item.meta.award, item.meta.designation, item.meta.researchInterests, item.meta.teachingInterests].filter(Boolean).join(" ").toLocaleLowerCase();
    return words.every(word => text.includes(word)) && fields.every(field => !filters[field] || item.meta[field]?.toLocaleLowerCase() === filters[field].toLocaleLowerCase());
  }).sort((a, b) => {
    if (sort === "duration") return compareMetric(durationMonths(a.meta.duration), durationMonths(b.meta.duration)) || byName(a, b);
    if (sort === "credits") return compareMetric(Number(a.meta.credits) || Infinity, Number(b.meta.credits) || Infinity) || byName(a, b);
    return byName(a, b);
  });

  const paths = track ? "/programs/level/" + track : "/" + directory;
  const pageSize = 8;
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(readQuery(query, "page"))) || 1));
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize);
  const items = rows.map(({slug, title, kind, description, meta}) => ({
    slug, title, kind, description, body: "",
    meta: Object.fromEntries(Object.entries(meta).filter(([key]) => key !== "sections" && key !== "courses")),
  }));
  return <AcademicDirectoryPage directory={directory} track={track} items={items} options={options} filters={filters} total={filtered.length} page={page} pages={pages} path={paths}/>;
}
