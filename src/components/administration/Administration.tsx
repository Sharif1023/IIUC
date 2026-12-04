"use client";
import {useEffect, useRef, useState} from "react";
import Image from "next/image";
import Link from "next/link";
import {ArrowUpRight, BookOpen, Building2, ClipboardCheck, FileText, Image as ImageIcon, LayoutDashboard, Link2, LogOut, Menu, Settings2, Shield, UsersRound, X} from "lucide-react";
import { api, errorMessage, useResource } from "@/components/portal/api";
import { useSiteConfig } from "@/components/public/SiteConfig";
import { consolePath, consoleViews, hasPermission, type ConsoleUser, type ConsoleView } from "./model";
import { Feedback, Heading, ResourceState } from "./primitives";
import { Dashboard, type DashboardData } from "./Dashboard";
import { ContentConsole } from "./ContentConsole";
import { MediaLibrary } from "./MediaLibrary";
import { HomepageSettings, NavigationSettings, UniversitySettings } from "./Settings";
import { AuditLog, RoleManagement, UserManagement } from "./Identity";

const icons = {
  overview: LayoutDashboard, content: FileText, media: ImageIcon, homepage: Building2,
  navigation: Link2, settings: Settings2, users: UsersRound, roles: Shield, audit: ClipboardCheck,
};
const groups = ["Workspace", "Publishing", "Administration"] as const;

export function Administration({view,create=false}: {view: ConsoleView;create?: boolean}) {
  const {settings}=useSiteConfig();
  const session = useResource<{user: ConsoleUser | null}>("/api/auth/me");
  const legacyUser = session.data?.user?.role === "superadmin" && !session.data.user.permissions;
  const legacy = useResource<DashboardData>(legacyUser ? "/api/administration/dashboard" : null);
  const [drawer, setDrawer] = useState(false);
  const drawerButton=useRef<HTMLButtonElement>(null);
  const [error, setError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const {refresh} = session;

  useEffect(() => {
    window.addEventListener("alderwick-session-expired", refresh);
    return () => window.removeEventListener("alderwick-session-expired", refresh);
  }, [refresh]);

  async function signOut() {
    setSigningOut(true);
    setError("");
    try {
      await api("/api/auth/logout", "POST");
      refresh();
    } catch (issue) { setError(errorMessage(issue)); }
    finally { setSigningOut(false); }
  }

  const account = session.data?.user;
  const user = account && { ...account, permissions:account.permissions || legacy.data?.permissions };
  if (!user) return <main className="ad-shell ad-entry">
    <div className="ad-entry-panel">
      <Image src={settings.logoUrl} alt="" width={58} height={58} unoptimized/>
      <Heading title="University administration"/>
      <ResourceState {...session} retry={refresh}/>
      {!session.loading && !session.error && <>
        <p>Sign in with an authorized university account to open the administration workspace.</p>
        <Link className="ad-button" href="/portal/login">Sign in</Link>
        <Link className="ad-text-link" href="/">Return to the university website</Link>
      </>}
    </div>
  </main>;

  if (legacyUser && !legacy.data) return <main className="ad-shell ad-entry"><div className="ad-entry-panel">
    <Heading title="University administration"/>
    <ResourceState {...legacy} retry={legacy.refresh}/>
    <Link className="ad-text-link" href="/portal">Return to my portal</Link>
  </div></main>;

  const available = Object.entries(consoleViews).filter(([, config]) => hasPermission(user, config.permission)) as [ConsoleView, typeof consoleViews[ConsoleView]][];
  if (!available.length) return <main className="ad-shell ad-entry"><div className="ad-entry-panel">
    <Shield size={32}/><Heading title="Administration access required"/>
    <p>Your account has no administration permissions.</p>
    <Link className="ad-button" href="/portal">Return to my portal</Link>
  </div></main>;

  const panels = {
    overview: <Dashboard user={user} initial={legacy.data}/>, content: <ContentConsole key={String(create)} user={user} create={create}/>, media: <MediaLibrary key={String(create)} user={user} create={create}/>,
    homepage: <HomepageSettings canWrite={hasPermission(user, "settings.write")}/>,
    navigation: <NavigationSettings canWrite={hasPermission(user, "settings.write")}/>,
    settings: <UniversitySettings canWrite={hasPermission(user, "settings.write")}/>,
    users: <UserManagement canWrite={user.role==="superadmin"} currentUserId={user.id}/>,
    roles: <RoleManagement canWrite={user.role==="superadmin"}/>, audit: <AuditLog loginHistoryAvailable={!legacyUser}/>,
  };
  const permitted = hasPermission(user, consoleViews[view].permission);
  const selected = view === "overview" && !permitted ? available[0][0] : view;
  const selectedPermitted = hasPermission(user, consoleViews[selected].permission);
  return <div className="ad-shell" onKeyDown={event => {
    if (event.defaultPrevented || event.key!=="Escape" || !drawer) return;
    setDrawer(false);
    drawerButton.current?.focus();
  }}>
    <a href="#ad-main" className="ad-skip">Skip to content</a>
    <aside id="ad-sidebar" className={"ad-sidebar" + (drawer ? " ad-sidebar-open" : "")}>
      <header className="ad-brand"><Image src={settings.logoUrl} alt="" width={38} height={38} unoptimized/><span><strong>{settings.name}</strong><small>Administration</small></span></header>
      <nav aria-label="Administration navigation">
        {groups.map(group => {
          const links = available.filter(([, config]) => config.group === group);
          if (!links.length) return null;
          return <div className="ad-nav-group" key={group}><p>{group}</p>{links.map(([key,config]) => {
            const Icon = icons[key];
            return <Link key={key} href={consolePath(key)} aria-current={selected === key ? "page" : undefined} onClick={() => setDrawer(false)}><Icon size={17}/>{config.label}</Link>;
          })}</div>;
        })}
      </nav>
      <div className="ad-sidebar-bottom"><Link href="/portal"><BookOpen size={17}/> University portal</Link><Link href="/" target="_blank" rel="noopener"><ArrowUpRight size={17}/> View website</Link></div>
    </aside>
    <div className="ad-workspace">
      <header className="ad-topbar">
        <button ref={drawerButton} type="button" className="ad-icon ad-drawer" aria-controls="ad-sidebar" aria-label={drawer ? "Close administration navigation" : "Open administration navigation"} aria-expanded={drawer} onClick={() => setDrawer(value => !value)}>{drawer ? <X size={20}/> : <Menu size={20}/>}</button>
        <div className="ad-crumb"><Link href="/administration">Administration</Link><span aria-hidden="true">/</span><span>{consoleViews[selected].label}</span></div>
        <div className="ad-account"><span>{user.name}</span><button type="button" className="ad-button ad-secondary" onClick={signOut} disabled={signingOut}><LogOut size={16}/> {signingOut ? "Signing out…" : "Sign out"}</button></div>
      </header>
      <main id="ad-main" className="ad-main">
        <Feedback error>{error}</Feedback>
        {selectedPermitted ? panels[selected] : <><Heading title="Permission required"/><p>Your account cannot open this area. Choose a workspace from the navigation.</p></>}
      </main>
    </div>
  </div>;
}

