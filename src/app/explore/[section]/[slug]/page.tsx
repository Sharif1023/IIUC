import { notFound } from "next/navigation";
import { cache } from "react";
import { Publication } from "@/components/explore/Directory";
import { PublicServices } from "@/components/explore/PublicServices";
import { ServicePublication } from "@/components/explore/ServicePublication";
import { isSection } from "@/components/explore/sections";
import { withLegacyResearchDetails } from "@/content/phase2-services";
import { getContent, listContent } from "@/server/content";

export const dynamic = "force-dynamic";
const published = cache(getContent);
type Props = { params: Promise<{ section: string; slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props) {
  const { section, slug } = await params;
  const item = isSection(section) ? await published(slug) : null;
  if (!item || item.meta.section!==section || item.kind==="program-details") return {};
  return publicMetadata(item);
}

export default async function DetailPage({ params, searchParams }: Props) {
  const { section, slug } = await params;
  if (!isSection(section)) notFound();
  const item = await published(slug);
  if (!item || item.meta.section !== section || item.kind === "program-details") notFound();
  const query = await searchParams;
  const value = (name:string) => typeof query[name] === "string" ? query[name] as string : undefined;
  const serviceRecords = item.meta.serviceView ? await listContent({section}) : [];
  const directoryView = item.meta.publicView;
  const directoryRecords = directoryView === "sitemap" || directoryView === "offices" ?
    await listContent({officesOnly: directoryView === "offices"}) : [];
  return <Publication section={section} item={withLegacyResearchDetails(item)}>
    {item.meta.serviceView && <ServicePublication item={item} records={serviceRecords} selection={value("vacancy")} audience={value("audience")} day={value("day")}/>}
    {item.meta.publicView && <PublicServices view={item.meta.publicView} records={directoryRecords}/>}
  </Publication>;
}
import { publicMetadata } from "@/content/public-metadata";
