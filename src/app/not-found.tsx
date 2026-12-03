"use client";
import Link from "next/link";
import {Brand} from "@/components/public/SiteChrome";
import {useLanguage} from "@/components/public/Language";

export default function NotFound() {
  const {t}=useLanguage();
  return <main id="main-content" className="au-system-state"><Brand/><h1>{t("Page not found","পৃষ্ঠাটি পাওয়া যায়নি")}</h1>
    <p>{t("Browse the university directory to find a published page.","প্রকাশিত পৃষ্ঠা খুঁজতে বিশ্ববিদ্যালয় নির্দেশিকা দেখুন।")}</p>
    <Link className="au-button pine" href="/explore">{t("University directory","বিশ্ববিদ্যালয় নির্দেশিকা")}</Link></main>;
}
