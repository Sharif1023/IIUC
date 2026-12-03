import { notFound } from "next/navigation";
import { SectionDirectory } from "@/components/explore/Directory";
import { PublicationArchive, type ArchiveQuery } from "@/components/explore/PublicationArchive";
import { isSection, sections } from "@/components/explore/sections";
import { campusToday, isArchiveSection } from "@/content/public-archives";
import { listContent } from "@/server/content";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ section: string }>; searchParams: Promise<ArchiveQuery> };

export async function generateMetadata({ params }: Props) {
  const { section } = await params;
  return isSection(section) ? { title: sections[section][0] } : {};
}

export default async function SectionPage({ params, searchParams }: Props) {
  const { section } = await params;
  if (!isSection(section)) notFound();
  const [items, query] = await Promise.all([listContent({ section }), searchParams]);
  if (isArchiveSection(section)) return <PublicationArchive section={section} items={items} query={query} today={campusToday()}/>;
  const first = (name: string) => typeof query[name] === "string" ? query[name] as string : "";
  return <SectionDirectory key={section + JSON.stringify(query)} section={section} items={items} initialSearch={first("q")} initialCategory={first("category") || first("level") || first("kind")} initialFaculty={first("faculty")} />;
}
