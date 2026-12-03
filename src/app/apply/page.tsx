import { ApplicantEntry } from "@/components/explore/ApplicantEntry";

export const metadata = { title: "Apply online" };
export default async function ApplyPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  const {program,draft} = await searchParams;
  const query = new URLSearchParams();
  if (typeof program === "string" && /^[a-z0-9-]{1,120}$/.test(program)) query.set("program",program);
  if (typeof draft === "string" && /^[0-9a-f-]{36}$/i.test(draft)) query.set("draft",draft);
  return <ApplicantEntry destination={"/portal/applications" + (query.size ? "?" + query.toString() : "")} />;
}
