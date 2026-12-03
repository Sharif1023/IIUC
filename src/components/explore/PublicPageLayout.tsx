import { PublicFooter, PublicHeader } from "@/components/public/SiteChrome";
import "./explore.css";

export default function PublicPageLayout({ children }: { children: React.ReactNode }) {
  return <><PublicHeader />{children}<PublicFooter /></>;
}
