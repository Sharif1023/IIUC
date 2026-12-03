"use client";
import {useLanguage} from "@/components/public/Language";
import {Brand} from "@/components/public/SiteChrome";

export default function ErrorPage({retry}:{retry:()=>void}) {
  const {t}=useLanguage();
  return <main id="main-content" className="au-system-state"><Brand/><h1>{t("This page couldn’t load.","পৃষ্ঠাটি লোড করা যায়নি।")}</h1>
    <p>{t("Try loading this page again.","পৃষ্ঠাটি আবার লোড করার চেষ্টা করুন।")}</p><button className="au-button pine" onClick={retry}>{t("Try again","আবার চেষ্টা করুন")}</button></main>;
}
