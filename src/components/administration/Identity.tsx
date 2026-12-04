"use client";
import { useState, type FormEvent } from "react";
import { Plus, Search } from "lucide-react";
import { api, errorMessage, useResource } from "@/components/portal/api";
import { dateLabel, humanize } from "./model";
import { Dialog, Empty, Feedback, Heading, Panel, ResourceState } from "./primitives";

type Role = {code: string; name: string; permissions: string[]};
type Profile = {id: string; name: string; email: string; role: string; roles: string[]; status: "active" | "suspended"; emailVerified: boolean; mfaEnabled: boolean; demo: boolean; createdAt: string};
type Permission = {code: string; name: string};
type RoleData = {roles: Role[]; permissions: Permission[]};

function UserEditor({user, roles, onClose, onSaved}: {user?: Profile; roles: Role[]; onClose: () => void; onSaved: () => void}) {
  const [name,setName] = useState(user?.name || "");
  const [email,setEmail] = useState(user?.email || "");
  const [password,setPassword] = useState("");
  const [assigned,setAssigned] = useState(user?.roles || []);
  const [status,setStatus] = useState(user?.status || "active");
  const [busy,setBusy] = useState(false);
  const [problem,setProblem] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!assigned.length) { setProblem("Select at least one role."); return; }
    setBusy(true); setProblem("");
    try {
      const data = user ? {name, status, roles:assigned} : {name,email,password,roles:assigned};
      await api(user ? "/api/administration/users/" + user.id : "/api/administration/users", user ? "PATCH" : "POST", data);
      onSaved();
    } catch (issue) { setProblem(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  return <Dialog title={user ? "Edit user" : "Create user"} onClose={onClose} busy={busy}>
    <form className="ad-form" onSubmit={save}>
      <label>Full name<input value={name} required maxLength={100} onChange={event => setName(event.target.value)}/></label>
      <label>Email address<input type="email" value={email} required readOnly={!!user} maxLength={254} onChange={event => setEmail(event.target.value)}/></label>
      {!user && <label>Initial password<input type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={password} onChange={event => setPassword(event.target.value)}/></label>}
      {user && <label>Account status<select value={status} onChange={event => setStatus(event.target.value as Profile["status"])}><option value="active">Active</option><option value="suspended">Suspended</option></select></label>}
      <fieldset className="ad-role-options"><legend>Assigned roles</legend>
        <div className="ad-fields">{roles.map(role => <label className="ad-check" key={role.code}>
          <input type="checkbox" checked={assigned.includes(role.code)} onChange={event => setAssigned(event.target.checked ? [...assigned,role.code] : assigned.filter(code => code !== role.code))}/>
          {role.name}
        </label>)}</div>
      </fieldset>
      <Feedback error>{problem}</Feedback>
      <button type="submit" className="ad-button" disabled={busy}>{busy ? "Saving…" : "Save user"}</button>
    </form>
  </Dialog>;
}

export function UserManagement({canWrite,currentUserId}: {canWrite:boolean;currentUserId:string}) {
  const entries = useResource<{items: Profile[]}>("/api/administration/users");
  const roles = useResource<RoleData>("/api/administration/roles");
  const [edit,setEdit] = useState<Profile | "new" | null>(null);
  const [query,setQuery] = useState("");
  const [notice,setNotice] = useState("");
  const rows = entries.data?.items.filter(item => [item.name,item.email,...item.roles].join(" ").toLowerCase().includes(query.toLowerCase().trim()));

  return <>
    <Heading title="Users" subtitle={canWrite?"Provision accounts, assign roles, and manage account status.":"Review accounts, role assignments, and account status."} action={canWrite&&<button type="button" className="ad-button" disabled={!roles.data} onClick={() => setEdit("new")}><Plus size={16}/> Create user</button>}/>
    <Feedback>{notice}</Feedback>
    <ResourceState {...entries} retry={entries.refresh}/>
    <ResourceState {...roles} retry={roles.refresh}/>
    {rows && <Panel title="Accounts">
      <label className="ad-search"><Search size={17}/><input type="search" aria-label="Search users" placeholder="Search by name, email, or role" value={query} onChange={event => setQuery(event.target.value)}/></label>
      {rows.length ? <div className="ad-table-region" tabIndex={0} role="region" aria-label="Accounts"><table className="ad-table">
        <thead><tr><th scope="col">Account</th><th scope="col">Roles</th><th scope="col">Status</th><th scope="col">Security</th>{canWrite&&<th scope="col">Actions</th>}</tr></thead>
        <tbody>{rows.map(item => <tr key={item.id}><th scope="row">{item.name}<span className="ad-table-note">{item.email}</span></th>
          <td>{item.roles.map(role => roles.data?.roles.find(value => value.code === role)?.name || humanize(role)).join(", ")}</td>
          <td><span className={"ad-tag " + item.status}>{humanize(item.status)}</span>{item.demo && <span className="ad-table-note">Demo account</span>}</td>
          <td>{item.emailVerified ? "Email verified" : "Email unverified"}<span className="ad-table-note">{item.mfaEnabled ? "MFA enabled" : "MFA not enabled"}</span></td>
          {canWrite&&<td>{item.role==="superadmin" ? <span className="ad-table-note">{item.id===currentUserId?"Manage in your profile":"Managed by server"}</span> :
            <button className="ad-button ad-secondary" disabled={!roles.data} type="button" aria-label={"Edit " + item.name} onClick={() => setEdit(item)}>Edit</button>}</td>}
        </tr>)}</tbody>
      </table></div> : <Empty>No accounts match the search.</Empty>}
    </Panel>}
    {canWrite && edit && roles.data && <UserEditor user={edit === "new" ? undefined : edit} roles={roles.data.roles.filter(role=>role.code!=="superadmin")} onClose={() => setEdit(null)} onSaved={() => {setEdit(null); setNotice("Account saved."); entries.refresh();}}/>}
  </>;
}

function RoleEditor({role, options, close, saved}: {role: Role; options: Permission[]; close: () => void; saved: () => void}) {
  const [selected,setSelected] = useState(role.permissions);
  const [busy,setBusy] = useState(false);
  const [problem,setProblem] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setProblem("");
    try {await api("/api/administration/roles/" + encodeURIComponent(role.code),"PATCH",{permissions:selected}); saved();}
    catch (error) {setProblem(errorMessage(error));}
    finally {setBusy(false);}
  }
  return <Dialog title={role.name + " permissions"} onClose={close} busy={busy}>
    <form className="ad-form" onSubmit={submit}>
      <fieldset className="ad-role-options"><legend>Permissions</legend><div className="ad-fields">{options.map(option =>
        <label className="ad-check" key={option.code}><input type="checkbox" checked={selected.includes(option.code)} onChange={event => setSelected(event.target.checked ? [...selected,option.code] : selected.filter(code => code !== option.code))}/>{option.name}</label>)}</div></fieldset>
      <Feedback error>{problem}</Feedback><button type="submit" className="ad-button" disabled={busy}>{busy ? "Saving…" : "Save permissions"}</button>
    </form>
  </Dialog>;
}

export function RoleManagement({canWrite}: {canWrite:boolean}) {
  const resource = useResource<RoleData>("/api/administration/roles");
  const [edit,setEdit] = useState<Role | null>(null);
  const [notice,setNotice] = useState("");
  return <>
    <Heading title="Roles and permissions" subtitle={canWrite?"Review roles and adjust their access to administrative functions.":"Review the access granted to each university role."}/>
    <Feedback>{notice}</Feedback><ResourceState {...resource} retry={resource.refresh}/>
    {resource.data && <Panel title="Available roles">
      <div className="ad-table-region" role="region" aria-label="Available roles" tabIndex={0}><table className="ad-table">
        <thead><tr><th scope="col">Role</th><th scope="col">Permissions</th>{canWrite&&<th scope="col">Actions</th>}</tr></thead>
        <tbody>{resource.data.roles.map(role => <tr key={role.code}><th scope="row">{role.name}<span className="ad-table-note">{role.code}</span></th>
          <td>{role.permissions.length ? role.permissions.map(permission => resource.data?.permissions.find(option => option.code===permission)?.name || permission).join(", ") : "—"}</td>
          {canWrite&&<td>{role.code === "superadmin" ? <span className="ad-table-note">Built-in access</span> : <button type="button" className="ad-button ad-secondary" onClick={() => setEdit(role)}>Edit permissions</button>}</td>}
        </tr>)}</tbody>
      </table></div>
    </Panel>}
    {canWrite && edit && resource.data && <RoleEditor role={edit} options={resource.data.permissions} close={() => setEdit(null)} saved={() => {setEdit(null); setNotice("Role permissions saved."); resource.refresh();}}/>}
  </>;
}

type Entry = {id: string; action: string; actorName: string | null; createdAt: string; resourceId: string};
type Login = {id: string; name: string | null; outcome: string; occurredAt: string};

export function AuditLog({loginHistoryAvailable=true}: {loginHistoryAvailable?: boolean}) {
  const [tab,setTab] = useState<"activity" | "login">("activity");
  const [query,setQuery] = useState("");
  const [page,setPage] = useState(1);
  const activity = useResource<{items: Entry[]; total: number; page: number}>(
    tab === "activity" ? "/api/administration/audit?page=" + page : null,
  );
  const history = useResource<{items: Login[]}>(tab === "login" ? "/api/administration/identity/history" : null);
  const rows = tab === "login" ?
    history.data?.items.map(entry => ({id:entry.id,action:entry.outcome,name:entry.name,date:entry.occurredAt,resource:""})) :
    activity.data?.items.map(entry => ({id:entry.id,action:entry.action,name:entry.actorName,date:entry.createdAt,resource:entry.resourceId}));
  const matches = rows?.filter(row => `${row.action} ${row.name || ""} ${row.resource}`.toLowerCase().includes(query.toLowerCase().trim()));
  const state = tab === "login" ? history : activity;
  return <>
    <Heading title="Audit log" subtitle="Review administrative changes and sign-in outcomes."/>
    {loginHistoryAvailable && <div className="ad-tabs" role="group" aria-label="Audit views">
      <button type="button" className="ad-button ad-secondary" aria-pressed={tab==="activity"} onClick={() => {setTab("activity"); setQuery("");}}>Administrative activity</button>
      <button type="button" className="ad-button ad-secondary" aria-pressed={tab==="login"} onClick={() => {setTab("login"); setQuery("");}}>Login history</button>
    </div>}
    <ResourceState {...state} retry={state.refresh}/>
    {matches && <Panel title={tab==="login" ? "Recent sign-ins" : "Recorded activity"} action={tab==="activity" && activity.data && <span className="ad-count">{activity.data.total.toLocaleString()} records</span>}>
      <label className="ad-search"><Search size={16}/><input type="search" aria-label="Search displayed audit entries" placeholder="Search displayed entries" value={query} onChange={event => setQuery(event.target.value)}/></label>
      {matches.length ? <div className="ad-table-region" role="region" aria-label="Audit entries" tabIndex={0}><table className="ad-table">
        <thead><tr><th scope="col">{tab==="login" ? "Outcome" : "Action"}</th><th scope="col">Account</th><th scope="col">Date and time</th>{tab==="activity" && <th scope="col">Resource</th>}</tr></thead>
        <tbody>{matches.map(row => <tr key={row.id}><th scope="row">{humanize(row.action)}</th><td>{row.name || "—"}</td><td>{dateLabel(row.date)}</td>{tab==="activity" && <td>{row.resource || "—"}</td>}</tr>)}</tbody>
      </table></div> : <Empty>No matching entries.</Empty>}
      {tab==="activity" && activity.data && activity.data.total>30 && <nav className="ad-pagination" aria-label="Audit log pages">
        <button className="ad-button ad-secondary" type="button" disabled={page<=1} onClick={() => setPage(page-1)}>Previous</button>
        <span>Page {activity.data.page} of {Math.ceil(activity.data.total/30)}</span>
        <button className="ad-button ad-secondary" type="button" disabled={page>=Math.ceil(activity.data.total/30)} onClick={() => setPage(page+1)}>Next</button>
      </nav>}
    </Panel>}
  </>;
}

