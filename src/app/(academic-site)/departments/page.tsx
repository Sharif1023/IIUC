import { academicDirectories, type AcademicQuery } from "@/components/academics/catalog";
import { renderDirectory } from "@/components/academics/directory-server";

export const dynamic = "force-dynamic";
const directory = "departments";
export const metadata = {
  title: academicDirectories[directory].title,
  description: academicDirectories[directory].description,
};

export default async function Page({searchParams}:{searchParams:Promise<AcademicQuery>}) {
  return renderDirectory(directory,await searchParams);
}
