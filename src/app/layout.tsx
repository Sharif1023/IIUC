import type { Metadata } from "next";
import { cache, type CSSProperties } from "react";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/lora";
import "@fontsource-variable/lora/wght-italic.css";
import "@fontsource-variable/noto-sans-bengali";
import "./globals.css";
import { LanguageProvider } from "@/components/public/Language";
import { SiteConfigProvider } from "@/components/public/SiteConfig";
import { defaultHomepage, defaultNavigation, defaultSettings, publicSettings } from "@/content/site-settings";
import { getPublicSite } from "@/server/site-settings";

export const dynamic="force-dynamic";
const loadSite=cache(async()=>{
 try{return await getPublicSite();}
 catch{return {settings:publicSettings(defaultSettings),menus:defaultNavigation,homepage:defaultHomepage};}
});

export async function generateMetadata():Promise<Metadata> {
 const {settings}=await loadSite();
 return {
  title:{default:settings.seoTitle||settings.name,template:`%s | ${settings.name}`},
  description:settings.seoDescription||settings.description,
  icons:{icon:settings.logoUrl},
  ...(settings.canonicalUrl?{metadataBase:new URL(settings.canonicalUrl)}:{}),
 };
}

export default async function RootLayout({children}:{children:React.ReactNode}){
 const config=await loadSite();
 const {settings}=config;
 const palette={"--pine":settings.primaryColor,"--gold":settings.accentColor} as CSSProperties;
 return <html lang={settings.defaultLanguage}><body style={palette}>
  <SiteConfigProvider config={config}>
   <LanguageProvider defaultLanguage={settings.defaultLanguage} enabledLanguages={settings.enabledLanguages}>{children}</LanguageProvider>
  </SiteConfigProvider>
 </body></html>;
}
