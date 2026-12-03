import { notFound } from "next/navigation";
import { PublicationArchive, type ArchiveQuery } from "@/components/explore/PublicationArchive";
import { campusToday, categoriesFor, isArchiveSection } from "@/content/public-archives";
import { listContent } from "@/server/content";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ section: string; category: string }>; searchParams: Promise<ArchiveQuery> };

export async function generateMetadata({ params }: Props) {
  const { section,category } = await params;
  if (!isArchiveSection(section) || !Object.hasOwn(categoriesFor(section), category)) return {};
  return { title: categoriesFor(section)[category][0] };
}

export default async function Page({ params,searchParams }: Props) {
  const { section,category } = await params;
  if (!isArchiveSection(section) || !Object.hasOwn(categoriesFor(section), category)) notFound();
  const [items,query] = await Promise.all([listContent({ section }), searchParams]);
  return <PublicationArchive section={section} category={category} items={items} query={query} today={campusToday()}/>;
}

