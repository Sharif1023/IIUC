"use client";
import Link from "next/link";
import { ArrowUpRight, Bell, BookOpen, Building2, ClipboardCheck, FileStack, GraduationCap, LayoutGrid, Newspaper, UsersRound } from "lucide-react";
import { useResource } from "@/components/portal/api";
import { dateLabel, hasPermission, humanize, type ConsoleUser } from "./model";
import { Empty, Heading, Panel, ResourceState } from "./primitives";

const metrics = [
  ["students", "Total students", GraduationCap],
  ["employees", "Total employees", UsersRound],
  ["faculties", "Faculties", Building2],
  ["departments", "Departments", LayoutGrid],
  ["programs", "Academic programs", BookOpen],
  ["applications", "Admission applications", FileStack],
  ["pendingApprovals", "Pending approvals", ClipboardCheck],
  ["publishedNotices", "Published notices", Newspaper],
] as const;

export type DashboardData = {
  metrics: Record<typeof metrics[number][0], number | null>;
  finance: { transactions: number; postedCreditsCents: number; postedDebitsCents: number; currency: string } | null;
  academic: { courses: number; semesters: number; sections: number; enrollments: number } | null;
  activity: {id: string; action: string; actorName: string | null; createdAt: string}[];
  notifications: {id: string; title: string; body?: string; createdAt: string}[];
  permissions: string[];
  available?: {finance: boolean; admissions: boolean; activity: boolean; approvals?: boolean};
};

export function Dashboard({user, initial}: {user: ConsoleUser; initial?: DashboardData}) {
  const resource = useResource<DashboardData>(initial ? null : "/api/administration/dashboard");
  const data = initial || resource.data;
  const actions = [
    ["cms.write", "Create a publication", "/administration/content?new=1"],
    ["media.manage", "Add to the media library", "/administration/media?new=1"],
    ["settings.write", "Edit university settings", "/administration/settings"],
    ["identity.manage", user.role==="superadmin"?"Manage users":"View users", "/administration/users"],
  ].filter(([permission]) => hasPermission(user, permission));
  const currencyFormat = data?.finance && new Intl.NumberFormat("en-BD", { style: "currency", currency: data.finance.currency });

  return <>
    <Heading title="Administration overview" subtitle={`Welcome, ${user.name}. View institutional records and recent activity.`}/>
    <ResourceState {...resource} retry={resource.refresh}/>
    {data && <>
      <section className="ad-metrics" aria-label="University statistics">
        {metrics.filter(([key]) => data.metrics[key] != null &&
          (key!=="applications" || data.available?.admissions !== false) &&
          (key!=="pendingApprovals" || data.available?.approvals !== false)).map(([key,label,Icon]) =>
          <article className="ad-metric" key={key}><Icon size={20}/><strong>{data.metrics[key]?.toLocaleString()}</strong><span>{label}</span></article>)}
      </section>
      <div className="ad-panel-grid">
        {data.available?.finance !== false && data.finance && currencyFormat && <Panel title="Financial overview">
          <dl className="ad-facts">
            <div><dt>Posted credits</dt><dd>{currencyFormat.format(data.finance.postedCreditsCents / 100)}</dd></div>
            <div><dt>Posted debits</dt><dd>{currencyFormat.format(data.finance.postedDebitsCents / 100)}</dd></div>
            <div><dt>Transactions</dt><dd>{data.finance.transactions.toLocaleString()}</dd></div>
          </dl>
        </Panel>}
        {data.academic && <Panel title="Academic statistics"><dl className="ad-facts">
          {Object.entries(data.academic).map(([key,value]) => <div key={key}><dt>{humanize(key)}</dt><dd>{value.toLocaleString()}</dd></div>)}
        </dl></Panel>}
        {data.available?.activity !== false && <Panel title="Recent activity">
          {data.activity.length ? <ul className="ad-event-list">{data.activity.map(item =>
            <li key={item.id}><strong>{humanize(item.action)}</strong><span>{item.actorName || "System"} · {dateLabel(item.createdAt)}</span></li>)}</ul> : <Empty>No recent activity is visible to this account.</Empty>}
        </Panel>}
        <Panel title="System notifications" action={<Link className="ad-text-link" href="/portal/notifications"><Bell size={15}/> Open notifications</Link>}>
          {data.notifications.length ? <ul className="ad-event-list">{data.notifications.map(item =>
            <li key={item.id}><strong>{item.title}</strong>{item.body && <p>{item.body}</p>}<span>{dateLabel(item.createdAt)}</span></li>)}</ul> : <Empty>No system notifications.</Empty>}
        </Panel>
        {actions.length > 0 && <Panel title="Quick actions"><ul className="ad-event-list">{actions.map(([,title,href]) => <li key={href}><Link className="ad-text-link" href={href}>{title}<ArrowUpRight size={15}/></Link></li>)}</ul></Panel>}
      </div>
    </>}
  </>;
}

