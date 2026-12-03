"use client";
import { createContext, useContext, type ReactNode } from "react";
import { defaultHomepage, defaultNavigation, defaultSettings, publicSettings, type PublicSite } from "@/content/site-settings";

export const defaultPublicSite = {settings:publicSettings(defaultSettings),menus:defaultNavigation,homepage:defaultHomepage};
const SiteContext=createContext<PublicSite>(defaultPublicSite);

export function SiteConfigProvider({children,config}:{children:ReactNode;config:PublicSite}) {
  return <SiteContext.Provider value={config}>{children}</SiteContext.Provider>;
}

export function useSiteConfig() {
  return useContext(SiteContext);
}

