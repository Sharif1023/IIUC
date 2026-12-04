"use client";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Bell, BookOpen, Check, ClipboardList, FileText, Folder, LayoutGrid, Search, UserRound } from "lucide-react";
import { api, errorMessage, useResource } from "./api";
import { AuthenticatorSettings } from "./account-security";
import { canOpen, formatDate, futureModules, initials, label, roleNames, viewTitles, type Application, type Content, type ErpAvailability, type Notice, type SearchResult, type User, type View } from "./model";
import { Button, DataState, Empty, Feedback, Modal, Panel, Stat, Title } from "./ui";

type NoticeList = ReturnType<typeof useResource<{items: Notice[]}>>;
const descriptions: Partial<Record<View, string>> = {
  applications: "Prepare a draft, submit it, and follow its progress.",
  review: "Review admissions records and issue a decision.",
  content: "Edit and publish university website content.",
  notifications: "Read your university and application updates.",
  profile: "View account details and update your display name.",
  academics:"Review academic structures, course sections and timetables.",
  "course-registration":"Register for available sections and manage course requests.",
  attendance:"Record or review course attendance.",
  "student-records":"Review your program, results and student records.",
  students:"Find student records in your academic scope.",
  "academic-office":"Review department activity and approvals.",
  "student-requests":"Submit or review university requests.",
  teaching:"Manage assigned sections, materials, assessments and grades.",
  learning:"Read your course materials and submit class assignments.",
};
function activeViews(user: User,features?:ErpAvailability) {
  return (Object.keys(descriptions) as View[]).filter((view) => canOpen(view,user,features));
}
export function Dashboard({ user, notices, features }: { user: User; notices: NoticeList; features?:ErpAvailability }) {
  const services=activeViews(user,features);
  const applicationScope = canOpen("applications", user) ? "own" : canOpen("review", user) ? "review" : null;
  const apps = useResource<{items: Application[]}>(applicationScope ? `/api/applications?scope=${applicationScope}` : null);
  const cms = useResource<{items: Content[]}>(canOpen("content", user) ? "/api/cms" : null);
  const isApplicant = applicationScope === "own";
  const unread = notices.data?.items.filter((notice) => !notice.read);
  const recent = notices.data?.items.slice(0, 3);
  return <>
    <div className="pw-kicker"><span/> {roleNames[user.role].toUpperCase()} PORTAL</div>
    <Title heading={`Welcome, ${user.name}.`} text="Your university services and latest updates."/>
    <div className="pw-stats">
      <Stat icon={Bell} title="Unread notifications" value={unread?.length ?? "—"} href="/portal/notifications"/>
      {applicationScope && <Stat icon={ClipboardList} title={isApplicant ? "My applications" : "Awaiting review"} value={(isApplicant ? apps.data?.items : apps.data?.items.filter((item) => item.status === "submitted"))?.length ?? "—"} href={isApplicant ? "/portal/applications" : "/portal/review"}/>}
      {user.role === "superadmin" && <Stat icon={FileText} title="Published items" value={cms.data?.items.filter((item) => item.published).length ?? "—"} href="/portal/content"/>}
      <Stat icon={LayoutGrid} title="Available services" value={services.length} href="/portal/modules"/>
    </div>
    {apps.error && <DataState error={apps.error} retry={apps.refresh}/>}
    {cms.error && <DataState error={cms.error} retry={cms.refresh}/>}
    <div className="pw-dashboard-grid">
      <Panel title="Recent notifications" action={<Link className="pw-text-link" href="/portal/notifications">View all <ArrowRight size={14}/></Link>}>
        <DataState {...notices} retry={notices.refresh}/>
        {recent && (recent.length ? <ul className="pw-list">{recent.map((item) => <li key={item.id}><span className="pw-item-icon"><Bell size={17}/></span><div><strong>{item.title}</strong><p>{item.body}</p><small>{formatDate(item.createdAt)}</small></div>{!item.read && <span className="pw-dot" aria-label="Unread"/>}</li>)}</ul> : <Empty icon={Bell} title="You’re all caught up" text="New notifications will appear here."/>)}
      </Panel>
      <Panel title="Quick access"><ul className="pw-link-list">{services.filter((view) => view !== "notifications").map((view) => <li key={view}><Link href={`/portal/${view}`}>{view === "profile" ? <UserRound size={17}/> : <Folder size={17}/>}<span>{viewTitles[view]}</span><ArrowRight size={14}/></Link></li>)}<li><Link href="/portal/modules"><LayoutGrid size={17}/><span>Module directory</span><ArrowRight size={14}/></Link></li></ul></Panel>
    </div>
  </>;
}
export function ModuleDirectory({ user,features }: { user: User; features?:ErpAvailability }) {
  return <><Title heading="Module directory" text="Services available to your assigned roles and modules planned for future phases."/>
    <Panel title="Available services"><ul className="pw-list">{activeViews(user,features).map((view) => <li key={view}><span className="pw-item-icon"><LayoutGrid size={17}/></span><div><Link className="pw-text-link" href={`/portal/${view}`}>{viewTitles[view]} <ArrowRight size={13}/></Link><p>{descriptions[view]}</p></div></li>)}</ul></Panel>
    <Panel title="Planned modules"><ul className="pw-list">{futureModules[user.role].map((name) => <li key={name}><span className="pw-item-icon"><BookOpen size={17}/></span><strong>{name}</strong><span className="pw-chip pw-trailing">Planned</span></li>)}</ul></Panel>
  </>;
}
export function Profile({ user, onUpdated }: { user: User; onUpdated: (user: User) => void }) {
  const [name, setName] = useState(user.name);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const { user: updated } = await api<{ user: User }>("/api/profile", "PATCH", { name: name.trim() });
      setName(updated.name); onUpdated(updated); setMessage("Your profile has been updated.");
    } catch (issue) { setError(errorMessage(issue)); } finally { setBusy(false); }
  }
  return <><Title heading="My profile" text="View your university account and update your display name."/><Panel title="Account details">
    <div className="pw-profile"><div className="pw-profile-id"><span className="pw-avatar pw-avatar-big">{initials(user.name)}</span><div><h3>{user.name}</h3><p>{roleNames[user.role]} portal</p></div></div>
    <form className="pw-form" onSubmit={submit}><label>Display name<input value={name} required maxLength={100} autoComplete="name" onChange={(event) => setName(event.target.value)}/></label>
    <label>Email address<input type="email" value={user.email} readOnly/></label><label>Assigned roles<input value={user.roles.map(label).join(", ")} readOnly/></label>
    {user.emailVerified===false && <Link className="pw-text-btn" href="/account/verify">Verify your email address</Link>}
    <Feedback error>{error}</Feedback><Feedback>{message}</Feedback><div><Button busy={busy} disabled={!name.trim() || name.trim() === user.name}>Save changes</Button></div></form></div>
  </Panel><AuthenticatorSettings user={user} onUpdated={onUpdated}/></>;
}
export function Notifications({ notices }: { notices: NoticeList }) {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const items = notices.data?.items.filter((item) => !unreadOnly || !item.read);
  async function mark(id: string) {
    setBusy(id); setError("");
    try { await api("/api/notifications", "PATCH", { id }); notices.refresh(); }
    catch (issue) { setError(errorMessage(issue)); } finally { setBusy(""); }
  }
  return <><Title heading="Notifications" text="Messages and updates for your account."/><Feedback error>{error}</Feedback>
    <Panel title="Inbox" action={<label className="pw-check"><input type="checkbox" checked={unreadOnly} onChange={(event) => setUnreadOnly(event.target.checked)}/> Unread only</label>}>
      <DataState {...notices} retry={notices.refresh}/>
      {items && (items.length ? <ul className="pw-list">{items.map((item) => <li key={item.id}><span className="pw-item-icon"><Bell size={17}/></span><div><strong>{item.title}</strong><p>{item.body}</p><small>{formatDate(item.createdAt)}</small>{!item.read && <button type="button" disabled={!!busy} className="pw-text-btn pw-mark-read" onClick={() => void mark(item.id)}><Check size={14}/>{busy === item.id ? "Updating…" : "Mark as read"}</button>}</div></li>)}</ul> : <Empty icon={Bell} title={unreadOnly ? "No unread notifications" : "Your inbox is empty"} text="University and application updates will appear here."/>)}
    </Panel></>;
}
export function PortalSearch({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => { const timer = setTimeout(() => setDebounced(query.trim()), 180); return () => clearTimeout(timer); }, [query]);
  const results = useResource<{results: SearchResult[]}>(debounced.length >= 2 ? `/api/search?q=${encodeURIComponent(debounced)}` : null);
  const pending = query.trim().length >= 2 && query.trim() !== debounced;
  return <Modal title="Search the university" onClose={onClose}><label className="pw-search-input"><Search size={18}/><input aria-label="Search the university" autoFocus placeholder="Search programs, publications, and services" value={query} maxLength={100} onChange={(event) => setQuery(event.target.value)}/></label>
    {query.trim().length < 2 ? <p className="pw-hint">Enter at least two characters to search.</p> : <>
      <DataState loading={pending || results.loading} error={pending ? undefined : results.error} retry={results.refresh}/>
      {!pending && results.data && (results.data.results.length ? <ul className="pw-results">{results.data.results.map((item) => <li key={`${item.type}-${item.id}`}><Link href={item.href} onClick={onClose}><small>{label(item.type)}</small><strong>{item.title}</strong><p>{item.description}</p></Link></li>)}</ul> : <Empty icon={Search} title="No results found" text="Try another program, publication, or service name."/>)}
    </>}
  </Modal>;
}
