"use client";

import Image from "next/image";
import { mediaReference } from "@/content/editorial";
import Link from "next/link";
import { ArrowUpRight, BookOpen, ChevronRight, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { useLanguage } from "@/components/public/Language";
import type { PublicSeedItem } from "@/content/public-seed";
import { academicHref, campusImage } from "./catalog";

export type Bilingual = readonly [string, string];
type Crumb = { label: Bilingual; href?: string };

export function AcademicHero({ title, description, image, crumbs, portrait = false, children }: {
  title: Bilingual;
  description: Bilingual;
  image?: string;
  crumbs: Crumb[];
  portrait?: boolean;
  children?: ReactNode;
}) {
  const { t } = useLanguage();
  const navigation = [{ label: ["Home", "প্রচ্ছদ"] as const, href: "/" }, { label: ["Academics", "শিক্ষা"] as const, href: "/explore/academics" }, ...crumbs];
  const galleryImage = campusImage(image);
  return <header className="ac-hero">
    <div className="au-wrap">
      <nav aria-label={t("Breadcrumb", "পৃষ্ঠার অবস্থান")} className="ac-crumb">
        <ol>{navigation.map(({ label, href }, index) => <li key={index}>
          {index > 0 && <ChevronRight size={13} aria-hidden/>}
          {href ? <Link href={href}>{t(...label)}</Link> : <span aria-current="page">{t(...label)}</span>}
        </li>)}</ol>
      </nav>
      <div className="ac-hero-grid">
        <div>
          <div className="au-kicker"><i/>{t("Alderwick academics", "অল্ডারউইক শিক্ষা কার্যক্রম")}</div>
          <h1>{t(...title)}</h1>
          <p>{t(...description)}</p>
          {children}
        </div>
        {(galleryImage || portrait) && <div className={portrait ? "ac-portrait" : "ac-hero-image"}>
          {galleryImage
            ? <Image src={galleryImage} unoptimized={Boolean(mediaReference(galleryImage))} fill sizes={portrait ? "260px" : "(max-width: 700px) 92vw, 37vw"} alt={portrait ? t("Illustrative profile portrait", "নমুনা প্রোফাইল প্রতিকৃতি") : ""} preload/>
            : <UserRound aria-label={t("Portrait unavailable", "ছবি প্রকাশিত হয়নি")} size={70}/>}
        </div>}
      </div>
    </div>
  </header>;
}

export function AcademicCards({ items, empty }: { items: PublicSeedItem[]; empty: Bilingual }) {
  const { t } = useLanguage();
  if (!items.length) return <div className="ac-empty"><BookOpen size={22} aria-hidden/><p>{t(...empty)}</p></div>;
  return <div className="ac-cards">
    {items.map(item => <Link className="ac-card" href={academicHref(item)} key={item.slug}>
      <div className="ac-card-body">
        {item.meta.category && <div className="au-kicker">{item.meta.category}</div>}
        <h3>{t(item.title, item.meta.titleBn || item.title)}</h3>
        <p>{t(item.description, item.meta.descriptionBn || item.description)}</p>
      </div>
      <ArrowUpRight size={20} aria-hidden/>
    </Link>)}
  </div>;
}

export function CrossNavigation({ current }: { current: string }) {
  const { t } = useLanguage();
  const destinations = [
    ["faculties", "Faculties & institutes", "অনুষদ ও ইনস্টিটিউট"],
    ["departments", "Departments", "বিভাগ"],
    ["people", "Faculty & staff", "শিক্ষক ও কর্মী"],
    ["programs", "Program finder", "প্রোগ্রাম অনুসন্ধান"],
  ];
  return <nav aria-label={t("Academic sections", "শিক্ষা বিভাগের নেভিগেশন")} className="ac-cross-nav">
    {destinations.map(([href, en, bn]) => <Link key={href} href={"/" + href} aria-current={current === href ? "page" : undefined}>{t(en,bn)}</Link>)}
  </nav>;
}
