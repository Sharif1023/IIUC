import { notFound } from "next/navigation";
import { listContent } from "@/server/content";
import type { PublicSeedItem } from "@/content/public-seed";
import { departmentTopics } from "./catalog";
import { readAcademicItem, readAcademicUpdates, readPrograms } from "./catalog-server";
import { DepartmentProfile, FacultyProfile } from "./Organizations";
import { PersonProfile, ProgramProfile } from "./Profiles";

function memberOfFaculty(item:PublicSeedItem, faculty:PublicSeedItem, departments:PublicSeedItem[]) {
  if (item.meta.facultySlug) return item.meta.facultySlug === faculty.slug;
  if (item.meta.department) return departments.some(department => department.slug === item.meta.department);
  return item.meta.faculty?.toLowerCase() === faculty.title.replace(/^Faculty of /i, "").toLowerCase();
}

export async function renderFaculty(slug:string) {
  const [item, departmentList, programs, people, updates] = await Promise.all([
    readAcademicItem(slug,"faculty"), listContent({kind:"department"}), readPrograms(),
    listContent({kind:"person"}), readAcademicUpdates(),
  ]);
  if (!item) notFound();
  const departments = departmentList.filter(department => department.meta.facultySlug === slug);
  const matches = (candidate:PublicSeedItem) => memberOfFaculty(candidate, item, departments);
  return <FacultyProfile item={item} departments={departments} programs={programs.filter(matches)}
    people={people.filter(matches)} updates={updates.filter(matches)}/>;
}

export async function renderDepartment(slug:string, section = "overview") {
  if (!departmentTopics.some(([topic]) => topic === section)) notFound();
  const [item, programs, people, updates] = await Promise.all([
    readAcademicItem(slug,"department"), readPrograms(), listContent({kind:"person"}), readAcademicUpdates(),
  ]);
  if (!item) notFound();
  const faculty = item.meta.facultySlug ? await readAcademicItem(item.meta.facultySlug, "faculty") : null;
  const matches = (candidate:PublicSeedItem) => candidate.meta.department === slug;
  return <DepartmentProfile item={item} section={section} faculty={faculty} programs={programs.filter(matches)}
    people={people.filter(matches)} updates={updates.filter(matches)}/>;
}

export async function renderPerson(slug:string) {
  const item = await readAcademicItem(slug,"person");
  if (!item) notFound();
  const department = item.meta.department ? await readAcademicItem(item.meta.department,"department") : null;
  return <PersonProfile item={item} department={department}/>;
}

export async function renderProgram(item:PublicSeedItem) {
  const [department, coordinator] = await Promise.all([
    item.meta.department ? readAcademicItem(item.meta.department,"department") : null,
    item.meta.coordinator ? readAcademicItem(item.meta.coordinator,"person") : null,
  ]);
  return <ProgramProfile item={item} department={department} coordinator={coordinator}/>;
}
