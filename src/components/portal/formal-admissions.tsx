"use client";
import { useState,type FormEvent,type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { api,errorMessage,useResource } from "./api";
import { formatDate,label } from "./model";
import { Button,DataState,Feedback,Panel } from "./ui";

const kinds=["photo","certificate","transcript","other"];
type Choice={id:string;title:string;academicSessionId?:string;programId?:string};
type Session={id:string;name:string;academicSessionId:string;published:boolean;opensAt:string;closesAt:string};
type Intake={id:string;sessionId:string;session:string;program:string;slug:string;opensAt:string;closesAt:string;open:boolean;
  requiredDocuments:string[];eligibility:string;feeMinor:string;minimumScore:string|null;seats:number;resultsPublishedAt:string|null};
type RecordItem={id:string;intakeId:string;program:string;slug:string;applicantName:string;status:string;statement:string;details:Record<string,string>;
  documents:{kind:string;filename:string;verified:boolean}[];requiredDocuments:string[];feeMinor:string;paidAt:string|null;offeredAt:string|null;
  offerExpiresAt:string|null;offerActive:boolean;acceptedAt:string|null;studentNumber:string|null;terms:string|null;testName:string|null;testStartsAt:string|null;
  testLocation:string|null;testInstructions:string|null;score:string|null;waitlistedAt:string|null;meritPosition:number|null;resultsPublished:boolean};
type Workspace={intakes:Intake[];applications:RecordItem[];sessions:Session[];plans:Choice[];programs:Choice[];terms:Choice[];batches:Choice[]};

const timeFields=["opensAt","closesAt","expiresAt","startsAt"];
const endpoint=(action:string)=>`/api/admissions/${action}`;
const fee=(amount:string)=>`BDT ${(Number(amount)/100).toLocaleString("en-BD",{minimumFractionDigits:2,maximumFractionDigits:2})}`;
const dateTime=(value:string)=>new Date(value).toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short"});
const documentUrl=(id:string,kind:string)=>endpoint(`${id}/documents/${kind}`);

function Select({name,title,items,value,onChange}:{name:string;title:string;items:Choice[];value?:string;onChange?:(value:string)=>void}) {
  return <label>{title}<select name={name} value={value} required onChange={onChange?event=>onChange(event.target.value):undefined}>
    <option value="">Choose {title.toLowerCase()}</option>{items.map(item=><option value={item.id} key={item.id}>{item.title}</option>)}
  </select></label>;
}

function Form({children,busy,submit,title}:{children:ReactNode;busy:boolean;submit:(event:FormEvent<HTMLFormElement>)=>void;title:string}) {
  return <form className="pw-form pw-erp-inline" onSubmit={submit}>{children}<Button type="submit" className="pw-btn-out" busy={busy}>{title}</Button></form>;
}

export function FormalAdmissions({review,canDecide,canRecordPayment,initialProgram,initialDraft,onChanged}:{review:boolean;canDecide:boolean;
  canRecordPayment:boolean;initialProgram?:string;initialDraft?:string;onChanged:()=>void}) {
  const resource=useResource<Workspace>(endpoint(`workspace?scope=${review?"review":"own"}`));
  const router=useRouter();
  const [selection,select]=useState(initialDraft||"");
  const [session,setSession]=useState("");
  const [program,setProgram]=useState("");
  const [intake,setIntake]=useState("");
  const [resultsIntake,setResultsIntake]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");
  const item=resource.data?.applications.find(entry=>entry.id===selection);
  const cohort=resource.data?.sessions.find(entry=>entry.id===session);
  const available=resource.data?.intakes.filter(entry=>entry.open)||[];
  const selectedIntake=available.find(entry=>entry.id===intake)||available.find(entry=>entry.slug===initialProgram)||available[0];
  const merit=resource.data?.applications.filter(entry=>entry.intakeId===resultsIntake && entry.meritPosition!==null)
    .sort((a,b)=>Number(a.meritPosition)-Number(b.meritPosition))||[];
  const caseError=async (action:()=>Promise<void>)=>{
    setBusy(true);setError("");setMessage("");
    try { await action(); resource.refresh();onChanged(); }
    catch (issue) {setError(errorMessage(issue));}
    finally {setBusy(false);}
  };
  function perform(action:string,body:Record<string,unknown>,success:string,method="POST") {
    return caseError(async()=>{
      const result=await api<{id:string;studentNumber?:string}>(endpoint(action),method,body);
      setMessage(success);
      if (action==="apply") select(result.id);
      if (action==="accept") {
        window.dispatchEvent(new Event("alderwick-account-updated"));
        router.push("/portal/student-records");
      }
    });
  }
  function form(action:string,success:string,base:Record<string,unknown>={},method="POST") {
    return (event:FormEvent<HTMLFormElement>)=>{
      event.preventDefault();
      const data=new FormData(event.currentTarget);
      const value:Record<string,unknown>=Object.fromEntries(data);
      for (const key of timeFields) if (typeof value[key]==="string" && value[key]) value[key]=new Date(value[key]).toISOString();
      if (value.minimumScore==="") delete value.minimumScore;
      if (value.feeMinor==="") delete value.feeMinor;
      delete value.requiredDocuments;
      if (action==="intakes") value.requiredDocuments=data.getAll("requiredDocuments");
      void perform(action,{...value,...base},success,method);
    };
  }
  function upload(event:FormEvent<HTMLFormElement>,id:string) {
    event.preventDefault();
    const data=new FormData(event.currentTarget),file=data.get("file"),kind=data.get("kind");
    if (!(file instanceof File) || !file.size || typeof kind!=="string") return;
    void caseError(async()=>{
      const response=await fetch(documentUrl(id,kind),{method:"PUT",headers:{"Content-Type":file.type||"application/octet-stream"},body:file});
      if (!response.ok) {
        const detail=await response.json().catch(()=>({}));
        throw new Error(detail.error||"The document could not be uploaded.");
      }
      setMessage("Document uploaded.");
    });
  }
  return <Panel title={review?"Formal admissions review":"Published intakes"}>
    <DataState {...resource} retry={resource.refresh}/><Feedback error>{error}</Feedback><Feedback>{message}</Feedback>
    {resource.data&&<>
      {!review && (available.length>0?<Form title="Start or open application" busy={busy} submit={form("apply","Application opened.")}>
        <Select name="intakeId" title="Open intake" items={available.map(entry=>({id:entry.id,title:`${entry.program} · ${entry.session}`}))}
          value={selectedIntake?.id||""} onChange={setIntake}/>
        {selectedIntake&&<p>Closes {dateTime(selectedIntake.closesAt)}. {Number(selectedIntake.feeMinor)>0?`Admission fee ${fee(selectedIntake.feeMinor)}.`:"No admission fee."} {selectedIntake.eligibility}</p>}
      </Form>:<p className="pw-erp-inline">There are no open formal admissions intakes.</p>)}
      {review&&canDecide&&<>
        <details className="pw-erp-inline"><summary>Create an admissions session</summary><Form title="Create session" busy={busy} submit={form("sessions","Admissions session created.")}>
          <div className="pw-erp-fields"><label>Admissions session name<input name="name" required maxLength={120}/></label>
            <Select name="academicSessionId" title="Academic session" items={resource.data.plans}/>
            <label>Applications open<input name="opensAt" type="datetime-local" required/></label><label>Applications close<input name="closesAt" type="datetime-local" required/></label></div>
        </Form></details>
        <details className="pw-erp-inline"><summary>Configure a program intake</summary><Form title="Create intake" busy={busy} submit={form("intakes","Program intake created.")}>
          <div className="pw-erp-fields"><Select name="sessionId" title="Admissions session" items={resource.data.sessions.map(row=>({id:row.id,title:row.name}))} value={session} onChange={value=>{setSession(value);setProgram("");}}/>
            <Select name="programId" title="Program" items={resource.data.programs} value={program} onChange={setProgram}/>
            <Select name="batchId" title="Batch" items={resource.data.batches.filter(row=>row.academicSessionId===cohort?.academicSessionId && row.programId===program)}/>
            <Select name="semesterId" title="Entry semester" items={resource.data.terms.filter(row=>row.academicSessionId===cohort?.academicSessionId)}/>
            <label>Available seats<input name="seats" type="number" min="1" max="10000" required/></label>
            <label>Minimum score<input name="minimumScore" type="number" min="0" max="100" step="0.01"/></label>
            <label>Application fee in paisa<input name="feeMinor" type="number" min="0" step="1"/></label></div>
          <fieldset><legend>Required documents</legend>{kinds.map(kind=><label className="pw-check" key={kind}><input name="requiredDocuments" type="checkbox" value={kind}/>{label(kind)}</label>)}</fieldset>
          <label>Eligibility requirements<textarea name="eligibility" maxLength={1800}/></label>
        </Form></details>
        {resource.data.sessions.length>0&&<details className="pw-erp-inline"><summary>Publish an admissions session</summary><ul className="pw-list">
          {resource.data.sessions.map(row=><li key={row.id}><div><strong>{row.name}</strong><p>{formatDate(row.opensAt)} to {formatDate(row.closesAt)}</p></div>
            <Button type="button" className="pw-btn-out" busy={busy} onClick={()=>void perform("publish",{sessionId:row.id,published:!row.published},row.published?"Session withdrawn.":"Session published.")}>
              {row.published?"Withdraw session":"Publish session"}</Button></li>)}
        </ul></details>}
        {resource.data.intakes.length>0&&<details className="pw-erp-inline"><summary>Schedule an admission test</summary><Form title="Save test" busy={busy} submit={form("test","Admission test scheduled.")}>
          <div className="pw-erp-fields"><Select name="intakeId" title="Program intake" items={resource.data.intakes.map(row=>({id:row.id,title:`${row.program} · ${row.session}`}))}/>
            <label>Test name<input name="name" maxLength={120} required/></label><label>Test starts<input name="startsAt" type="datetime-local" required/></label>
            <label>Location<input name="location" maxLength={200} required/></label></div>
          <label>Instructions<textarea name="instructions" maxLength={1800}/></label>
        </Form></details>}
        {resource.data.intakes.length>0&&<details className="pw-erp-inline"><summary>Merit list and results</summary>
          <Select name="meritIntake" title="Intake for merit list" items={resource.data.intakes.map(row=>({id:row.id,title:`${row.program} · ${row.session}`}))}
            value={resultsIntake} onChange={setResultsIntake}/>
          {merit.length>0&&<ol className="pw-list">{merit.map(row=><li key={row.id}><div><strong>{row.meritPosition}. {row.applicantName}</strong>
            <p>Score {row.score} / 100{row.waitlistedAt?" · Waiting list":""}</p></div><button type="button" className="pw-text-btn" onClick={()=>select(row.id)}>Review application</button></li>)}</ol>}
          {resultsIntake&&(resource.data.intakes.find(row=>row.id===resultsIntake)?.resultsPublishedAt
            ?<p>Results published to individual applicants.</p>
            :<Button type="button" className="pw-btn-out" busy={busy} onClick={()=>void perform("results",{intakeId:resultsIntake},"Results published.")}>Publish applicant results</Button>)}
        </details>}
      </>}
      {resource.data.applications.length>0&&<div className="pw-erp-inline"><Select name="record" title="Formal application" value={selection} onChange={select}
        items={resource.data.applications.map(entry=>({id:entry.id,title:`${review?`${entry.applicantName} · `:""}${entry.program} · ${label(entry.status)}`}))}/></div>}
      {item&&<div className="pw-erp-inline" key={item.id}>
        <h3>{item.program}</h3><p><span className="pw-chip">{item.acceptedAt?"Enrolled":item.waitlistedAt?"Waiting list":label(item.status)}</span> {review&&item.applicantName}</p>
        {item.score!==null&&<p>Admission score {item.score} / 100. {item.meritPosition!==null&&`Merit position ${item.meritPosition}.`}</p>}
        {Number(item.feeMinor)>0&&<p>Admission fee {fee(item.feeMinor)}. {item.paidAt?"Payment recorded.":"Payment pending."}</p>}
        {item.studentNumber&&<p>Student number {item.studentNumber}</p>}
        {item.testName&&item.testStartsAt&&item.status!=="draft"&&item.status!=="declined"&&<p>{item.testName}, {dateTime(item.testStartsAt)} at {item.testLocation}. {item.testInstructions} {!review&&<a className="pw-text-btn" href={endpoint(`admit-card?id=${item.id}`)}>Download admit card</a>}</p>}
        {item.terms&&<p className="pw-prewrap">{item.terms}</p>}
        {!review&&item.offerExpiresAt&&<p>Offer deadline {dateTime(item.offerExpiresAt)}. <a className="pw-text-btn" href={endpoint(`offer-letter?id=${item.id}`)}>Download offer letter</a></p>}
        {item.status==="draft"&&!review?<>
          <Form title="Save application" busy={busy} submit={form("application","Application saved.",{id:item.id},"PATCH")}>
            <div className="pw-erp-fields"><label>Contact number<input name="phone" type="tel" maxLength={25} defaultValue={item.details.phone}/></label>
              <label>Guardian information<input name="guardian" maxLength={240} defaultValue={item.details.guardian}/></label>
              <label>Quota claim (if applicable)<input name="quota" maxLength={200} defaultValue={item.details.quota}/></label></div>
            <label>Education<textarea name="education" maxLength={1200} defaultValue={item.details.education}/></label>
            <label>Academic results<textarea name="results" maxLength={1200} defaultValue={item.details.results}/></label>
            <label>Personal statement<textarea name="statement" maxLength={5000} defaultValue={item.statement}/></label>
          </Form>
          <Form title="Upload document" busy={busy} submit={event=>upload(event,item.id)}>
            <p>Required documents {item.requiredDocuments.map(label).join(", ")||"None"}. Each file may be up to 5 MB.</p>
            <label>Document type<select name="kind">{kinds.map(kind=><option key={kind} value={kind}>{label(kind)}</option>)}</select></label>
            <label>PDF or image<input name="file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp,image/avif,image/gif" required/></label>
          </Form>
          <Button type="button" busy={busy} onClick={()=>void perform("submit",{id:item.id},"Application submitted.")}>Submit formal application</Button>
        </>:<>
          {item.statement&&<p className="pw-prewrap">{item.statement}</p>}
          {review&&<dl className="pw-erp-details"><dt>Education</dt><dd>{item.details.education}</dd><dt>Results</dt><dd>{item.details.results}</dd>
            <dt>Contact number</dt><dd>{item.details.phone}</dd><dt>Guardian</dt><dd>{item.details.guardian||"Not provided"}</dd>
            {item.details.quota&&<><dt>Quota claim</dt><dd>{item.details.quota}</dd></>}</dl>}
        </>}
        {item.documents.length>0&&<ul className="pw-list">{item.documents.map(doc=><li key={doc.kind}>
          <a className="pw-text-btn" href={documentUrl(item.id,doc.kind)}>{doc.filename}</a><span className="pw-chip">{doc.verified?"Verified":"Pending verification"}</span>
          {review&&canDecide&&!doc.verified&&item.status==="submitted"&&<Button type="button" className="pw-btn-out" busy={busy}
            onClick={()=>void perform("verify-document",{id:item.id,kind:doc.kind},"Document verified.")}>Verify {label(doc.kind).toLowerCase()}</Button>}
        </li>)}</ul>}
        {review&&canDecide&&(item.status==="submitted"||(item.offeredAt&&item.offerExpiresAt&&!item.acceptedAt&&!item.offerActive))&&<>
          {item.status==="submitted"&&<>
            <Form title="Record eligibility score" busy={busy} submit={form("score","Eligibility score recorded.",{id:item.id})}>
              <label>Score for the merit list<input name="score" type="number" min="0" max="100" step="0.01" required defaultValue={item.score||undefined}/></label>
            </Form>
            {item.score!==null&&<Button type="button" className="pw-btn-out" busy={busy} onClick={()=>void perform("waitlist",
              {id:item.id,waitlisted:!item.waitlistedAt},item.waitlistedAt?"Removed from waiting list.":"Added to waiting list.")}>
              {item.waitlistedAt?"Remove from waiting list":"Add to waiting list"}
            </Button>}
          </>}
          <Form title="Issue admission offer" busy={busy} submit={form("offer","Admission offer issued.",{id:item.id})}>
            <div className="pw-erp-fields"><label>Eligibility score<input name="score" type="number" min="0" max="100" step="0.01" required defaultValue={item.score||undefined}/></label>
              <label>Offer deadline<input name="expiresAt" type="datetime-local" required/></label></div><label>Offer terms<textarea name="terms" required maxLength={3500}/></label>
          </Form>
          {item.status==="submitted"&&<Form title="Decline application" busy={busy} submit={form("decline","Application declined.",{id:item.id})}>
            <label>Decision reason<textarea name="reason" maxLength={3500} required/></label>
          </Form>}
        </>}
        {review&&canRecordPayment&&!item.paidAt&&Number(item.feeMinor)>0&&(item.status==="submitted"||item.status==="approved")&&
          <Form title="Record confirmed payment" busy={busy} submit={form("payment","Confirmed payment recorded.",{id:item.id,amountMinor:Number(item.feeMinor)})}>
            <label>Finance receipt reference<input name="reference" required maxLength={100}/></label>
          </Form>}
        {!review&&item.status==="approved"&&!item.acceptedAt&&item.offerActive&&
          <Button type="button" busy={busy} disabled={Number(item.feeMinor)>0&&!item.paidAt} onClick={()=>void perform("accept",{id:item.id},"Enrollment confirmed.")}>Accept offer and enroll</Button>}
      </div>}
    </>}
  </Panel>;
}
