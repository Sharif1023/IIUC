"use client";
import { useState, type FormEvent } from "react";
import { ArrowRight, FileText, Plus } from "lucide-react";
import { api, errorMessage, useResource } from "./api";
import { FormalAdmissions } from "./formal-admissions";
import { formatDate, label, type Application, type ApplicationStatus, type Content } from "./model";
import { Button, DataState, Empty, Feedback, Filter, Modal, Panel, Table, Title } from "./ui";

const options = ["draft", "submitted", "approved", "declined"].map((value) => ({ value, label: label(value) }));
function ApplicationEditor({ item, program, onClose, onSaved }: { item?: Application; program?: string; onClose: () => void; onSaved: (message: string) => void }) {
  const programs = useResource<{ items: Content[] }>("/api/content?kind=program");
  const [slug, setSlug] = useState(item?.programSlug ?? program ?? "");
  const [statement, setStatement] = useState(item?.statement ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const status = ((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value === "submitted" ? "submitted" : "draft";
    setError("");
    if (status === "submitted" && statement.trim().length < 10) { setError("Write at least 10 characters in your statement before submitting."); return; }
    setBusy(true);
    try {
      await api(item ? `/api/applications/${item.id}?scope=own` : "/api/applications", item ? "PATCH" : "POST", { programSlug: slug, statement, status });
      onSaved(status === "draft" ? "Your draft has been saved." : "Your application has been submitted for review.");
    } catch (issue) { setError(errorMessage(issue)); }
    finally { setBusy(false); }
  }
  const close = () => { if (!busy) onClose(); };
  return <Modal title={item ? "Edit application" : "New application"} onClose={close}>
    <DataState {...programs} retry={programs.refresh}/>
    {programs.data && <form className="pw-form" onSubmit={save}>
      <label><span id="pw-program-label">Academic program</span><select aria-labelledby="pw-program-label" required value={slug} onChange={(event) => setSlug(event.target.value)}><option value="">Select a program</option>{programs.data.items.map((entry) => <option value={entry.slug} key={entry.id}>{entry.title}</option>)}</select></label>
      <label>Personal statement<textarea rows={7} maxLength={5000} value={statement} onChange={(event) => setStatement(event.target.value)} placeholder="What interests you about this program?"/></label>
      <p className="pw-hint">Save a draft to continue later. Submitting sends your application to the admissions team and closes editing.</p>
      <Feedback error>{error}</Feedback>
      <div className="pw-actions"><Button className="pw-btn-out" type="submit" value="draft" disabled={busy}>Save draft</Button><Button type="submit" value="submitted" busy={busy}>Submit application <ArrowRight size={15}/></Button></div>
    </form>}
  </Modal>;
}
function ApplicationDetails({ item, review, onClose, onSaved }: { item: Application; review: boolean; onClose: () => void; onSaved: (message: string) => void }) {
  const [decision, setDecision] = useState<"approved" | "declined" | "">("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function decide() {
    if (!decision) return;
    setBusy(true);
    setError("");
    try { await api(`/api/applications/${item.id}?scope=review`, "PATCH", { status: decision }); onSaved(`Application ${decision}.`); }
    catch (issue) { setError(errorMessage(issue)); }
    finally { setBusy(false); }
  }
  return <Modal title="Application details" onClose={() => { if (!busy) onClose(); }}>
    <span className={`pw-chip pw-${item.status}`}>{label(item.status)}</span>
    <h3 className="pw-detail-title">{item.programTitle}</h3>
    <dl className="pw-detail-list"><div><dt>Applicant</dt><dd>{item.applicantName}</dd></div><div><dt>Last updated</dt><dd>{formatDate(item.updatedAt)}</dd></div></dl>
    <h4>Personal statement</h4><p className="pw-prewrap">{item.statement || "No statement entered."}</p>
    {review && item.status === "submitted" && <div className="pw-decision"><label><span id="pw-decision-label">Review decision</span><select aria-labelledby="pw-decision-label" value={decision} disabled={busy} onChange={(event) => setDecision(event.target.value as typeof decision)}><option value="">Choose a decision</option><option value="approved">Approve application</option><option value="declined">Decline application</option></select></label><p className="pw-hint">The applicant will see your decision in their portal.</p><Button type="button" busy={busy} disabled={!decision} onClick={() => void decide()}>Confirm decision</Button></div>}
    <Feedback error>{error}</Feedback>
  </Modal>;
}
export function Applications({ review = false, canDecide = false, canRecordPayment = false, initialProgram, initialDraft, formalAdmissions = false }: {
  review?: boolean; canDecide?:boolean; canRecordPayment?:boolean; initialProgram?: string; initialDraft?: string; formalAdmissions?:boolean;
}) {
  const resource = useResource<{ items: (Application & {formal?:boolean})[] }>(`/api/applications?scope=${review ? "review" : "own"}`);
  const [text, setText] = useState("");
  const [status, setStatus] = useState("");
  const [edit, setEdit] = useState<Application | "new" | null>(initialProgram && !initialDraft && !review ? "new" : null);
  const [openingPrefill,setOpeningPrefill]=useState(Boolean(initialProgram&&!initialDraft&&!review));
  const [requestedDraft, setRequestedDraft] = useState(initialDraft);
  const [open, setOpen] = useState<Application | null>(null);
  const [message, setMessage] = useState("");
  const matches = resource.data?.items.filter((item) => !(formalAdmissions&&item.formal) && (!status || item.status === status) && `${item.programTitle} ${item.applicantName}`.toLowerCase().includes(text.trim().toLowerCase())) ?? [];
  const linkedDraft = !review && requestedDraft && resource.data?.items.find((item) => item.id === requestedDraft && item.status === "draft" && !(formalAdmissions&&item.formal));
  const selectedEdit = (formalAdmissions&&openingPrefill&&edit==="new"?null:edit) || linkedDraft;
  function closeEditor() { setEdit(null); setRequestedDraft(undefined); setOpeningPrefill(false); }
  function saved(value: string) { closeEditor(); setOpen(null); setMessage(value); resource.refresh(); }
  return <>
    <Title heading={review ? "Application review" : "My applications"} text={review ? (canDecide?"Review submitted applications and record an admissions decision.":"Browse submitted admissions applications.") : "Prepare an application and follow its progress."} action={!review && <Button onClick={() => { setMessage(""); setOpeningPrefill(false); setEdit("new"); }}><Plus size={16}/> New application</Button>}/>
    <Feedback>{message}</Feedback>
    {requestedDraft && resource.data && !linkedDraft && !formalAdmissions && <Feedback error>This draft is unavailable for editing. Choose a record below.</Feedback>}
    {formalAdmissions&&<FormalAdmissions review={review} canDecide={canDecide} canRecordPayment={canRecordPayment}
      initialProgram={initialProgram} initialDraft={initialDraft} onChanged={resource.refresh}/>}
    <Panel title={review ? "Admissions records" : "Application records"}>
      <Filter text={text} setText={setText} value={status} setValue={setStatus} options={[{ value: "", label: "All statuses" }, ...options]} placeholder="Search applications" label="Filter by status"/>
      <DataState {...resource} retry={resource.refresh}/>
      {resource.data && (matches.length ? <Table title="Applications" columns={[review ? "Applicant & program" : "Program", "Status", "Updated", "Action"]} rows={matches.map((item) => ({ id: item.id, cells: [
        <div key="name"><strong>{review ? item.applicantName : item.programTitle}</strong>{review && <small>{item.programTitle}</small>}</div>,
        <span key="status" className={`pw-chip pw-${item.status as ApplicationStatus}`}>{label(item.status)}</span>, formatDate(item.updatedAt),
        <button key="action" className="pw-text-btn" aria-label={`Open application for ${item.programTitle}`} onClick={() => !review && item.status === "draft" ? setEdit(item) : setOpen(item)}>{!review && item.status === "draft" ? "Edit" : "View"} <ArrowRight size={13}/></button>,
      ] }))}/> : <Empty icon={FileText} title={text || status ? "No matching applications" : "No applications yet"} text={text || status ? "Try a different search or status." : review ? "Submitted applications will appear here for review." : "Choose New application to get started."}/>)}
    </Panel>
    {selectedEdit && <ApplicationEditor item={selectedEdit === "new" ? undefined : selectedEdit} program={initialProgram} onClose={closeEditor} onSaved={saved}/>}
    {open && <ApplicationDetails item={open} review={review&&canDecide} onClose={() => setOpen(null)} onSaved={saved}/>}
  </>;
}
