import { readAcademicItem } from "@/components/academics/catalog-server";
import { renderDepartment } from "@/components/academics/profiles-server";

export const dynamic = "force-dynamic";
type Params = { params:Promise<{slug:string}> };

export async function generateMetadata({params}:Params) {
  const {slug} = await params;
  const item = await readAcademicItem(slug,"department");
  return item ? { title:item.title, description:item.description } : {};
}

export default async function Page({params}:Params) {
  const {slug} = await params;
  return renderDepartment(slug);
}
