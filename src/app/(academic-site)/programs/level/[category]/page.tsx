import { notFound } from "next/navigation";
import { isTrack, programTracks, type AcademicQuery } from "@/components/academics/catalog";
import { renderDirectory } from "@/components/academics/directory-server";

export const dynamic = "force-dynamic";
type Params = { params:Promise<{category:string}> };

export async function generateMetadata({params}:Params) {
  const {category} = await params;
  return isTrack(category) ? {title:programTracks[category][0]} : {};
}

export default async function Page({params,searchParams}:Params & {searchParams:Promise<AcademicQuery>}) {
  const {category} = await params;
  if (!isTrack(category)) notFound();
  return renderDirectory("programs",await searchParams,category);
}
