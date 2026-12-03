import {PublicHeader,PublicFooter} from "@/components/public/SiteChrome";
import {Home} from "@/components/public/Home";
import {listHomepageContent} from "@/server/content";
import { campusToday } from "@/content/public-archives";
import type { Metadata } from "next";
import { getSettings } from "@/server/site-settings";
export const dynamic="force-dynamic";
export async function generateMetadata():Promise<Metadata> {
  const {canonicalUrl}=await getSettings();
  return canonicalUrl?{alternates:{canonical:canonicalUrl}}:{};
}
export default async function Page(){
  const items=await listHomepageContent();
  return <><PublicHeader/><Home items={items} today={campusToday()}/><PublicFooter/></>;
}
