"use client";
import { useState, type FormEvent } from "react";
import { ExternalLink, FileText, History, Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { api, errorMessage, useResource } from "@/components/portal/api";
import { ContentEditor, PreviewImage, RichView } from "./ContentEditor";
import { allStatuses, stateOf, transitions, workflowLabels, workflowPermissions, type Content, type Revision, type WorkflowAction, type WorkflowEvent } from "./content-model";
import { dateLabel, hasPermission, humanize, type ConsoleUser } from "./model";
import { Dialog, Empty, Feedback, Heading, Panel, ResourceState } from "./primitives";

type BulkAction = WorkflowAction | "delete";
type OpenPanel = {type:"new"} | {type:"edit"|"preview"|"history"; item:Content} | {type:"action"; ids:string[]; action:WorkflowAction} | {type:"delete"; items:Content[]};
const rowsPerPage = 30;
function WorkflowDialog({ids,action,close,saved}: {ids: string[]; action: WorkflowAction; close: () => void; saved: () => void}) {
  const [schedule,setSchedule] = useState("");
  const [expiry,setExpiry] = useState("");
  const [note,setNote] = useState("");
  const [busy,setBusy] = useState(false);
  const [problem,setProblem] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setProblem("");
    try {
      const payload = {action,scheduledAt:schedule ? new Date(schedule).toISOString() : undefined,expiresAt:expiry ? new Date(expiry).toISOString() : undefined,note};
      if (ids.length === 1) await api("/api/cms/" + ids[0] + "/workflow","POST",payload);
      else await api("/api/cms/bulk","POST",{...payload,ids});
      saved();
    } catch (issue) {setProblem(errorMessage(issue));}
    finally {setBusy(false);}
  }
  return <Dialog title={workflowLabels[action]} onClose={close} busy={busy}>
    <form className="ad-form" onSubmit={submit}>
      <p>{ids.length === 1 ? "Apply this change to the selected publication." : `Apply this change to ${ids.length} publications.`}</p>
      {action === "schedule" && <label>Publish at<input type="datetime-local" required value={schedule} onChange={event => setSchedule(event.target.value)}/></label>}
      {(action === "publish" || action === "schedule") && <label>Expiry date and time<input type="datetime-local" value={expiry} onChange={event => setExpiry(event.target.value)}/></label>}
      <label>Workflow note<textarea rows={3} maxLength={1000} value={note} onChange={event => setNote(event.target.value)}/></label>
      <Feedback error>{problem}</Feedback><button type="submit" className="ad-button" disabled={busy}>{busy ? "Updating…" : workflowLabels[action]}</button>
    </form>
  </Dialog>;
}

function PublicationInsight({item,history,close}: {item:Content; history: boolean; close: () => void}) {
  const path = "/api/cms/" + item.id;
  const current = useResource<{item: Content}>(path);
  const revisions = useResource<{revisions: Revision[];events: WorkflowEvent[]}>(history ? path + "/revisions" : null);
  const [selected,setSelected] = useState<number | null>(null);
  const revision = revisions.data?.revisions.find(row => row.number === selected);
  const content = revision || current.data?.item;
  return <Dialog title={history ? "Revision history" : "Publication preview"} onClose={close}>
    <ResourceState {...current} retry={current.refresh}/>
    {history && <>
      <ResourceState {...revisions} retry={revisions.refresh}/>
      <div className="ad-revision-list">
        {revisions.data?.revisions.map(row => <button type="button" className="ad-button ad-secondary" key={row.number}
          aria-pressed={selected===row.number} onClick={() => setSelected(row.number)}>
          Revision {row.number} · {row.authorName || "System"} · {dateLabel(row.createdAt)}
        </button>)}
      </div>
    </>}
    {content && <article className="ad-preview"><h3>{content.title}</h3><PreviewImage meta={content.meta}/><p>{content.description}</p><RichView blocks={content.richText} body={content.body}/></article>}
    {history && !!revisions.data?.events.length && <Panel title="Approval and publication activity"><ul className="ad-event-list">
      {revisions.data.events.map((event,index) => <li key={event.id || index}><strong>{humanize(event.action || event.toStatus || "Updated")}</strong>
        <span>{event.actorName || "System"} · {dateLabel(event.createdAt)}</span>{event.note && <p>{event.note}</p>}
      </li>)}</ul></Panel>}
  </Dialog>;
}

function DeletePublication({items,close,saved}: {items: Content[]; close: () => void; saved: () => void}) {
  const [busy,setBusy] = useState(false);
  const [problem,setProblem] = useState("");
  async function remove() {
    setBusy(true); setProblem("");
    try {
      if (items.length === 1) await api("/api/cms/"+items[0].id,"DELETE");
      else await api("/api/cms/bulk","POST",{ids:items.map(item=>item.id),action:"delete"});
      saved();
    }
    catch (issue) {setProblem(errorMessage(issue)); setBusy(false);}
  }
  return <Dialog title={items.length === 1 ? "Delete publication" : "Delete publications"} onClose={close} busy={busy}>
    <p>Remove <strong>{items.length === 1 ? items[0].title : `${items.length} selected publications`}</strong> from the publication library?</p>
    <Feedback error>{problem}</Feedback><button type="button" className="ad-button ad-danger-button" disabled={busy} onClick={remove}>
      {busy ? "Deleting…" : items.length === 1 ? "Delete publication" : "Delete publications"}</button>
  </Dialog>;
}

export function ContentConsole({user,create = false}: {user: ConsoleUser;create?: boolean}) {
  const resource = useResource<{items: Content[]}>("/api/cms");
  const canWrite = hasPermission(user,"cms.write");
  const canDelete = hasPermission(user,"cms.delete");
  const [open,setOpen] = useState<OpenPanel | null>(() => create && canWrite ? {type:"new"} : null);
  const [query,setQuery] = useState("");
  const [status,setStatus] = useState("");
  const [kind,setKind] = useState("");
  const [page,setPage] = useState(1);
  const [selected,setSelected] = useState<string[]>([]);
  const [bulk,setBulk] = useState<BulkAction | "">("");
  const [notice,setNotice] = useState("");
  const items=resource.data?.items.filter(row => !row.deletedAt) || [];
  const kinds=[...new Set(items.map(row => row.kind))].sort();
  const matches = items.filter(row => (!status || stateOf(row)===status) && (!kind || row.kind===kind) &&
    `${row.title} ${row.slug} ${row.meta.section}`.toLowerCase().includes(query.trim().toLowerCase()));
  const pages = Math.max(1,Math.ceil(matches.length/rowsPerPage));
  const current = Math.min(page,pages);
  const displayed = matches.slice((current-1)*rowsPerPage,current*rowsPerPage);
  const checked = displayed.filter(row => selected.includes(row.id));
  function allowedActions(item:Content) {
    const actions = [...transitions[stateOf(item)]];
    if (item.published && !actions.includes("archive")) actions.push("archive");
    return actions.filter(action => hasPermission(user,workflowPermissions[action]));
  }
  const bulkActions: BulkAction[] = checked.length ? allowedActions(checked[0]).filter(action => checked.every(item => allowedActions(item).includes(action))) : [];
  if (checked.length && canDelete) bulkActions.push("delete");
  const activeBulk = bulk && bulkActions.includes(bulk) ? bulk : "";
  function saved(message:string) { setOpen(null); setNotice(message); setSelected([]); resource.refresh(); }
  function go(next:number) {setPage(next);setSelected([]);}

  return <>
    <Heading title="Website content" subtitle="Create publications, organize reviews, and manage the public website." action={canWrite && <button type="button" className="ad-button" onClick={() => setOpen({type:"new"})}><Plus size={16}/> New publication</button>}/>
    <Feedback>{notice}</Feedback><ResourceState {...resource} retry={resource.refresh}/>
    {resource.data && <Panel title="Publications" action={<span className="ad-count">{matches.length.toLocaleString()} shown</span>}>
      <div className="ad-filters">
        <label className="ad-search"><Search size={17}/><input type="search" aria-label="Search publications" placeholder="Title, URL slug, or section" value={query} onChange={event => {setQuery(event.target.value);go(1);}}/></label>
        <label>Type<select value={kind} onChange={event => {setKind(event.target.value);go(1);}}><option value="">All types</option>{kinds.map(value => <option key={value} value={value}>{humanize(value)}</option>)}</select></label>
        <label>Status<select value={status} onChange={event => {setStatus(event.target.value);go(1);}}><option value="">All statuses</option>{allStatuses.map(value => <option key={value} value={value}>{humanize(value)}</option>)}</select></label>
        <label className="ad-check"><input type="checkbox" checked={displayed.length>0 && checked.length===displayed.length} disabled={!displayed.length} onChange={event => setSelected(event.target.checked ? displayed.map(item => item.id) : [])}/> Select displayed</label>
      </div>
      {checked.length > 0 && <div className="ad-filters ad-bulk">
        <span>{checked.length} selected</span>
        <label>Bulk action<select value={activeBulk} onChange={event => setBulk(event.target.value as BulkAction | "")}><option value="">Choose an action</option>{bulkActions.map(action => <option key={action} value={action}>{action==="delete" ? "Delete" : workflowLabels[action]}</option>)}</select></label>
        <button type="button" className="ad-button ad-secondary" disabled={!activeBulk} onClick={() => {
          if (activeBulk === "delete") setOpen({type:"delete",items:checked});
          else if (activeBulk) setOpen({type:"action",action:activeBulk,ids:checked.map(item => item.id)});
        }}>Apply action</button>
      </div>}
      {matches.length ? <div className="ad-table-region" role="region" aria-label="Publication list" tabIndex={0}><table className="ad-table">
        <thead><tr><th scope="col">Select</th><th scope="col">Publication</th><th scope="col">Status</th><th scope="col">Author</th><th scope="col">Actions</th></tr></thead>
        <tbody>{displayed.map(row => <tr key={row.id}>
          <td><input type="checkbox" aria-label={"Select " + row.title} checked={selected.includes(row.id)} onChange={event => setSelected(event.target.checked ? [...selected,row.id] : selected.filter(id => id!==row.id))}/></td>
          <th scope="row">{row.title}<span className="ad-table-note">{humanize(row.kind)} · {humanize(row.meta.section || "website")}</span>
            {row.scheduledAt && <span className="ad-table-note">Scheduled {dateLabel(row.scheduledAt)}</span>}{row.expiresAt && <span className="ad-table-note">Expires {dateLabel(row.expiresAt)}</span>}
          </th>
          <td><span className={"ad-tag " + stateOf(row)}>{humanize(stateOf(row))}</span></td><td>{row.authorName || "—"}</td>
          <td><div className="ad-row-actions ad-wrap-row">
            {canWrite && <button type="button" className="ad-button ad-secondary" aria-label={"Edit "+row.title} onClick={() => setOpen({type:"edit",item:row})}>Edit</button>}
            <button type="button" className="ad-icon" aria-label={"Preview "+row.title} onClick={() => setOpen({type:"preview",item:row})}><FileText size={16}/></button>
            <button type="button" className="ad-icon" aria-label={"Revision history for "+row.title} onClick={() => setOpen({type:"history",item:row})}><History size={16}/></button>
            {row.published && stateOf(row)==="published" && row.meta.section && row.kind!=="program-details" && <Link className="ad-icon" href={`/explore/${encodeURIComponent(row.meta.section)}/${encodeURIComponent(row.slug)}`} target="_blank" rel="noopener" aria-label={"Open public page for "+row.title}><ExternalLink size={16}/></Link>}
            {canDelete && <button type="button" className="ad-icon ad-danger" aria-label={"Delete "+row.title} onClick={() => setOpen({type:"delete",items:[row]})}><Trash2 size={16}/></button>}
            {allowedActions(row).length > 0 && <select className="ad-inline-select" aria-label={"Workflow for "+row.title} value="" onChange={event => {
              if (event.target.value) setOpen({type:"action",ids:[row.id],action:event.target.value as WorkflowAction});
            }}><option value="">Workflow…</option>{allowedActions(row).map(action => <option value={action} key={action}>{workflowLabels[action]}</option>)}</select>}
          </div></td>
        </tr>)}</tbody>
      </table></div> : <Empty>No publications match the selected filters.</Empty>}
      {pages>1 && <nav className="ad-pagination" aria-label="Publication pages">
        <button type="button" className="ad-button ad-secondary" disabled={current<=1} onClick={() => go(current-1)}>Previous</button>
        <span>Page {current} of {pages}</span>
        <button type="button" className="ad-button ad-secondary" disabled={current>=pages} onClick={() => go(current+1)}>Next</button>
      </nav>}
    </Panel>}
    {open?.type==="new" && <ContentEditor user={user} kinds={kinds} onClose={() => setOpen(null)} onSaved={() => saved("Publication created.")}/>}
    {open?.type==="edit" && <ContentEditor item={open.item} user={user} kinds={kinds} onClose={() => setOpen(null)} onSaved={() => saved("Publication saved.")}/>}
    {(open?.type==="preview" || open?.type==="history") && <PublicationInsight item={open.item} history={open.type==="history"} close={() => setOpen(null)}/>}
    {open?.type==="delete" && <DeletePublication items={open.items} close={() => setOpen(null)} saved={() => saved("Publication deleted.")}/>}
    {open?.type==="action" && <WorkflowDialog ids={open.ids} action={open.action} close={() => setOpen(null)} saved={() => saved("Publication workflow updated.")}/>}
  </>;
}

