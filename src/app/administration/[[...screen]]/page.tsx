import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Administration } from "@/components/administration/Administration";
import { isConsoleView } from "@/components/administration/model";
import "@/components/administration/console.css";

export const metadata: Metadata = { title: "University administration", robots: { index: false, follow: false } };

export default async function AdministrationPage({ params,searchParams }: { params: Promise<{ screen?: string[] }>; searchParams: Promise<{new?: string}> }) {
  const { screen = [] } = await params;
  const view = screen[0] ?? "overview";
  if (screen.length > 1 || !isConsoleView(view)) notFound();
  const create = (await searchParams).new === "1";
  return <Administration view={view} create={create} />;
}

