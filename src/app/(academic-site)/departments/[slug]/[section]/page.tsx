import { readAcademicItem } from "@/components/academics/catalog-server";
import { departmentTopics } from "@/components/academics/catalog";
import { renderDepartment } from "@/components/academics/profiles-server";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{slug:string; section:string}> };

export async function generateMetadata({params}:Params) {
  const {slug,section} = await params;
  const topic = departmentTopics.find(([name]) => name === section);
  if (!topic) return {};
  const item = await readAcademicItem(slug,"department");
  return item ? { title: topic[1] + " · " + item.title, description: item.description } : {};
}

export default async function Page({params}:Params) {
  const {slug,section} = await params;
  return renderDepartment(slug,section);
}
