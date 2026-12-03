"use client";
import { useState, type FormEvent } from "react";
import { FileText, Pencil, Plus } from "lucide-react";
import { api, errorMessage, useResource } from "./api";
import { label, type Content } from "./model";
import { Button, DataState, Empty, Feedback, Filter, Modal, Panel, Table, Title } from "./ui";

function ContentEditor({ item, items, onClose, onSaved }: { item?: Content; items: Content[]; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(item?.title ?? "");
  const [slug, setSlug] = useState(item?.slug ?? "");
  const [kind, setKind] = useState(item?.kind ?? "article");
  const [section, setSection] = useState(item?.meta.section ?? "about");
  const [description, setDescription] = useState(item?.description ?? "");
  const [body, setBody] = useState(item?.body ?? "");
  const [published, setPublished] = useState(item?.published ?? false);
  const [metaText, setMetaText] = useState(JSON.stringify(Object.fromEntries(Object.entries(item?.meta ?? {}).filter(([key]) => key !== "section")), null, 2));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const kinds = [...new Set(["article", "program", ...items.map((entry) => entry.kind)])].sort();
  const sections = [...new Set(["about", ...items.map((entry) => entry.meta.section).filter(Boolean)])].sort();
  async function save(event: FormEvent) {
    event.preventDefault();
    setError("");
    let metadata: unknown;
    try { metadata = JSON.parse(metaText || "{}"); }
    catch { setError("Additional fields must be a valid JSON object."); return; }
    if (!metadata || typeof metadata !== "object" || Array.isArray(metadata) || Object.values(metadata).some((value) => typeof value !== "string")) {
      setError("Use an object containing text values for additional fields."); return;
    }
    setBusy(true);
    try {
      await api(item ? `/api/cms/${item.id}` : "/api/cms", item ? "PATCH" : "POST", { title, slug, kind, description, body, published, meta: { ...metadata, section } });
      onSaved();
    } catch (issue) { setError(errorMessage(issue)); }
    finally { setBusy(false); }
  }
  return <Modal title={item ? "Edit content" : "New content"} onClose={() => { if (!busy) onClose(); }}>
    <form className="pw-form" onSubmit={save}>
      <label>Title<input required maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)}/></label>
      <label>URL slug<input required readOnly={!!item} maxLength={120} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="welcome-to-campus" value={slug} onChange={(event) => setSlug(event.target.value)}/></label>
      <div className="pw-field-grid"><label><span id="pw-section-label">Section</span><select aria-labelledby="pw-section-label" value={section} onChange={(event) => setSection(event.target.value)}>{sections.map((value) => <option key={value} value={value}>{label(value)}</option>)}</select></label><label><span id="pw-kind-label">Content type</span><select aria-labelledby="pw-kind-label" value={kind} disabled={!!item} onChange={(event) => setKind(event.target.value)}>{kinds.map((value) => <option key={value} value={value}>{label(value)}</option>)}</select></label></div>
      <label>Summary<textarea required rows={2} maxLength={500} value={description} onChange={(event) => setDescription(event.target.value)}/></label>
      <label>Body<textarea required rows={5} maxLength={24000} value={body} onChange={(event) => setBody(event.target.value)}/></label>
      <details className="pw-meta"><summary>Translations and additional fields</summary><p className="pw-hint">Enter text fields as JSON. Bengali titles and summaries use titleBn and descriptionBn. Program pages also use faculty, level, award and duration.</p><label>Publication metadata<textarea rows={6} spellCheck={false} value={metaText} onChange={(event) => setMetaText(event.target.value)}/></label></details>
      <label className="pw-check"><input type="checkbox" checked={published} onChange={(event) => setPublished(event.target.checked)}/> Publish on the university website</label>
      <Feedback error>{error}</Feedback><div className="pw-actions"><Button type="button" className="pw-btn-out" disabled={busy} onClick={onClose}>Cancel</Button><Button busy={busy} type="submit">Save content</Button></div>
    </form>
  </Modal>;
}
export function Cms() {
  const resource = useResource<{items: Content[]}>("/api/cms");
  const [editing, setEditing] = useState<Content | "new" | null>(null);
  const [text, setText] = useState("");
  const [status, setStatus] = useState("");
  const [message, setMessage] = useState("");
  const matches = resource.data?.items.filter((item) => (!status || item.published === (status === "published")) && `${item.title} ${item.kind} ${item.slug}`.toLowerCase().includes(text.trim().toLowerCase())) ?? [];
  return <>
    <Title heading="Website content" text="Create publications, update translations, and manage what visitors see." action={<Button disabled={!resource.data} onClick={() => { setMessage(""); setEditing("new"); }}><Plus size={16}/> New content</Button>}/>
    <Feedback>{message}</Feedback>
    <Panel title="Publication library"><Filter text={text} setText={setText} value={status} setValue={setStatus} placeholder="Search publications" label="Publication status" options={[{ value: "", label: "All publications" }, { value: "published", label: "Published" }, { value: "unpublished", label: "Unpublished" }]}/>
      <DataState {...resource} retry={resource.refresh}/>
      {resource.data && (matches.length ? <Table title="Publication library" columns={["Title", "Section", "Visibility", "Action"]} rows={matches.map((item) => ({ id: item.id, cells: [
        <div key="title"><strong>{item.title}</strong><small>{label(item.kind)}</small></div>, label(item.meta.section ?? ""),
        <span key="state" className={`pw-chip ${item.published ? "pw-approved" : "pw-draft"}`}>{item.published ? "Published" : "Unpublished"}</span>,
        <button key="edit" className="pw-text-btn" aria-label={`Edit ${item.title}`} onClick={() => setEditing(item)}><Pencil size={13}/> Edit</button>,
      ] }))}/> : <Empty icon={FileText} title="No publications found" text="Change the filters or create a publication."/>)}
    </Panel>
    {editing && resource.data && <ContentEditor item={editing === "new" ? undefined : editing} items={resource.data.items} onClose={() => setEditing(null)} onSaved={() => { setMessage("Your publication has been saved."); setEditing(null); resource.refresh(); }}/>}
  </>;
}
