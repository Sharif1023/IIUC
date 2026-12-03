"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUpRight, Bell, ChevronRight, ClipboardCheck, ClipboardList, FileText, House, LayoutGrid, LockKeyhole, LogOut, Menu, Search, UserRound, type LucideIcon } from "lucide-react";
import { Login } from "./login";
import { api, errorMessage, useResource } from "./api";
import { Applications } from "./applications";
import { Cms } from "./cms";
import { canDecideAdmissions, canOpen, initials, viewTitles, type Role, type User, type View, type Notice } from "./model";
import { Brand, DataState, Empty, Feedback, Modal } from "./ui";
import { Dashboard, ModuleDirectory, Notifications, PortalSearch, Profile } from "./workspace";

const navIcons: Partial<Record<View, LucideIcon>> = { dashboard: House, applications: ClipboardList, review: ClipboardCheck, content: FileText, modules: LayoutGrid, notifications: Bell, profile: UserRound };
const groups: { title: string; views: View[] }[] = [
  { title: "Workspace", views: ["dashboard", "applications", "review", "content", "modules"] },
  { title: "Account", views: ["notifications", "profile"] },
];
type Destination = { view: View; preferred: Role; program?: string; draft?: string };
function Navigation({ user, view, onNavigate }: { user: User; view: View; onNavigate?: () => void }) {
  return <nav aria-label="Portal navigation">{groups.map((group) => <div className="pw-nav-group" key={group.title}><div className="pw-nav-label">{group.title}</div>
    {group.views.filter((target) => canOpen(target, user)).map((target) => {
      const Icon = navIcons[target]!;
      return <Link className="pw-nav-link" aria-current={target === view ? "page" : undefined} key={target} href={`/portal/${target}`} onClick={onNavigate}><Icon size={17} strokeWidth={1.7}/><span>{viewTitles[target]}</span></Link>;
    })}</div>)}</nav>;
}
function Frame({ initialUser, destination, onLogout }: { initialUser: User; destination: Destination; onLogout: () => void }) {
  const [user, setUser] = useState(initialUser);
  const [search, setSearch] = useState(false);
  const [nav, setNav] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const notices = useResource<{ items: Notice[] }>("/api/notifications");
  const { program, draft } = destination;
  const view = destination.view === "login" ? "dashboard" : destination.view;
  async function logout() {
    setBusy(true); setError("");
    try { await api("/api/auth/logout", "POST"); onLogout(); }
    catch (issue) { setError(errorMessage(issue)); setBusy(false); }
  }
  const exit = <button className="pw-exit" type="button" disabled={busy} onClick={() => void logout()}><LogOut size={16}/>{busy ? "Signing out…" : "Sign out"}</button>;
  const administration = (user.role === "superadmin" || user.permissions?.some(permission=>["admin.dashboard.read","cms.read","media.read","settings.read","identity.manage","audit.read"].includes(permission))) && <Link href="/administration" className="pw-exit"><LayoutGrid size={16}/> Administration console</Link>;
  let content;
  if (!canOpen(view, user)) content = <section className="pw-panel"><Empty icon={LockKeyhole} title="Role-specific service" text="Your assigned roles do not include access to this service. You can return to your overview or sign in with another account."/><div className="pw-actions pw-center"><Link className="pw-btn" href="/portal/dashboard">My overview <ArrowRight size={15}/></Link></div></section>;
  else if (view === "applications" || view === "review") content = <Applications key={`${view}-${draft ?? ""}-${program ?? ""}`} review={view === "review"} canDecide={canDecideAdmissions(user.role,user.permissions)} initialProgram={program} initialDraft={draft}/>;
  else if (view === "content") content = <Cms/>;
  else if (view === "profile") content = <Profile user={user} onUpdated={setUser}/>;
  else if (view === "notifications") content = <Notifications notices={notices}/>;
  else if (view === "modules") content = <ModuleDirectory user={user}/>;
  else content = <Dashboard user={user} notices={notices}/>;

  return <div className="pw-shell"><a className="pw-skip" href="#portal-main">Skip to content</a>
    <aside className="pw-sidebar"><div className="pw-sidebar-top"><Brand/></div><Navigation user={user} view={view}/><div className="pw-sidebar-end">{administration}<Link href="/" className="pw-exit"><ArrowUpRight size={16}/> University website</Link>{exit}</div></aside>
    <div className="pw-shell-body"><header className="pw-topbar">
      <button className="pw-icon-btn pw-menu" aria-label="Open portal navigation" onClick={() => setNav(true)}><Menu size={20}/></button>
      <nav aria-label="Breadcrumb" className="pw-breadcrumb"><Link href="/portal/dashboard">Portal</Link><ChevronRight size={12}/><span>{viewTitles[view]}</span></nav>
      <div className="pw-top-actions"><button className="pw-header-search" aria-label="Search the university" onClick={() => setSearch(true)}><Search size={17}/><span>Search</span></button>
      <Link className="pw-icon-btn pw-bell" href="/portal/notifications" aria-label={`Notifications, ${notices.data?.items.filter((item) => !item.read).length ?? 0} unread`}><Bell size={18}/>{notices.data?.items.some((item) => !item.read) && <i/>}</Link>
      <Link href="/portal/profile" className="pw-avatar" aria-label="My profile">{initials(user.name)}</Link></div>
    </header><main className="pw-main" id="portal-main"><Feedback error>{error}</Feedback>{content}</main>
    <footer className="pw-shell-footer">Alderwick University <span>Thesis demonstration</span></footer></div>
    {search && <PortalSearch onClose={() => setSearch(false)}/>}
    {nav && <Modal title="Portal navigation" onClose={() => setNav(false)}><div className="pw-mobile-nav"><Navigation user={user} view={view} onNavigate={() => setNav(false)}/>{administration}<Link className="pw-exit" href="/"><ArrowUpRight size={16}/> University website</Link>{exit}</div></Modal>}
  </div>;
}
export function Portal(destination: Destination) {
  const auth = useResource<{user: User | null}>("/api/auth/me");
  const router = useRouter();
  const { refresh } = auth;
  useEffect(() => {
    window.addEventListener("alderwick-session-expired", refresh);
    return () => window.removeEventListener("alderwick-session-expired", refresh);
  }, [refresh]);
  function enter(user: User) {
    const target = destination.view === "login" || !canOpen(destination.view, user) ? "dashboard" : destination.view;
    const query = new URLSearchParams();
    if (target === "applications" && destination.program) query.set("program", destination.program);
    if (target === "applications" && destination.draft) query.set("draft", destination.draft);
    router.replace(`/portal/${target}${query.size ? `?${query}` : ""}`);
    refresh();
  }
  return <div className="pw-root">
    {auth.loading || auth.error ? <main className="pw-boot"><Brand/><DataState {...auth} retry={refresh}/></main> : auth.data?.user
      ? <Frame key={auth.data.user.id} destination={destination} initialUser={auth.data.user} onLogout={() => { router.replace("/portal/login"); refresh(); }}/>
      : <Login preferred={destination.preferred} onLogin={enter}/>}
  </div>;
}
