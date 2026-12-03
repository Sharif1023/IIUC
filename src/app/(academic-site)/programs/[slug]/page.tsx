import { notFound } from "next/navigation";
import { isTrack, programTracks, type AcademicQuery } from "@/components/academics/catalog";
import { readProgram } from "@/components/academics/catalog-server";
import { renderDirectory } from "@/components/academics/directory-server";
import { renderProgram } from "@/components/academics/profiles-server";

export const dynamic = "force-dynamic";
type Params = { params:Promise<{slug:string}> };

export async function generateMetadata({params}:Params) {
  const {slug} = await params;
  const item = await readProgram(slug);
  if (item) return publicMetadata(item);
  return isTrack(slug) ? {title:programTracks[slug][0]} : {};
}

export default async function Page({params,searchParams}:Params & {searchParams:Promise<AcademicQuery>}) {
  const {slug} = await params;
  const item = await readProgram(slug);
  if (item) return renderProgram(item);
  if (isTrack(slug)) return renderDirectory("programs",await searchParams,slug);
  notFound();
}
import { publicMetadata } from "@/content/public-metadata";
