import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Portal } from "../../../components/portal/portal";
import { isView, isRole, viewTitles } from "../../../components/portal/model";
import "../portal.css";

type Query = Record<string, string | string[] | undefined>;
type PageProps = { params: Promise<{path?: string[]}>; searchParams: Promise<Query> };
const single = (value: Query[string]) => typeof value === "string" ? value : "";

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { path } = await params;
  return { title: path?.[0] && isView(path[0]) ? viewTitles[path[0]] : "University portal", robots: { index: false, follow: false } };
}
export default async function PortalPage({ params, searchParams }: PageProps) {
  const [{path}, query] = await Promise.all([params, searchParams]);
  const route = path?.[0] ?? (single(query.view) || "dashboard");
  if ((path?.length ?? 0) > 1 || !isView(route)) notFound();
  const role = single(query.role);
  return <Portal view={route} preferred={isRole(role) ? role : route === "applications" ? "applicant" : "student"} program={single(query.program) || undefined} draft={single(query.draft) || undefined}/>;
}
