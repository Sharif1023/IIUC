import { readAcademicItem } from "@/components/academics/catalog-server";
import { renderFaculty } from "@/components/academics/profiles-server";

export const dynamic = "force-dynamic";
type Params = { params:Promise<{slug:string}> };

export async function generateMetadata({params}:Params) {
  const {slug} = await params;
  const item = await readAcademicItem(slug,"faculty");
  return item ? publicMetadata(item) : {};
}

export default async function Page({params}:Params) {
  const {slug} = await params;
  return renderFaculty(slug);
}
import { publicMetadata } from "@/content/public-metadata";
