"use client";
import { useState,type FormEvent } from "react";
import { api,errorMessage,useResource } from "./api";
import { formatDate,label,type User } from "./model";
import { Button,DataState,Empty,Feedback,Panel,Title } from "./ui";

const actions={"student-support":"Support request","student-record":"Academic record correction","student-withdrawal":"Withdrawal",
  "student-transfer":"Program transfer","student-graduation":"Graduation eligibility","student-transcript":"Transcript request","student-profile":"Profile change"};
type Action=keyof typeof actions;
type Item={id:string;action:Action;status:string;name:string;proposal:Record<string,string>;resolution:string;createdAt:string};
type Choice={id:string;title:string;programId?:string;sessionId?:string};
const resource="/api/student-records/requests";

export function StudentRequests({user}:{user:User}) {
  const canStudy=Boolean(user.permissions?.includes("student.self") && user.roles.includes("student"));
  const canOffice=Boolean(user.permissions?.some(value=>["academic.manage","academic.faculty","academic.department"].includes(value)));
  const [office,setOffice]=useState(canOffice&&!user.roles.includes("student")&&!user.roles.includes("applicant"));
  const [action,setAction]=useState<Action>("student-support");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");
  const [program,setProgram]=useState("");
  const [batch,setBatch]=useState("");
  const queue=useResource<{items:Item[];canDecide:boolean}>(resource+(office?"?scope=office":""));
  const catalog=useResource<{programs:Choice[];batches:Choice[];semesters:Choice[]}>(action==="student-transfer"?"/api/academic/transfer-options":null);
  const assessments=useResource<{exams:{id:string;name:string;code:string;mark:string|null}[]}>(action==="student-record"?"/api/student-records/self":null);
  const session=catalog.data?.batches?.find(item=>item.id===batch)?.sessionId;
  async function submit(event:FormEvent<HTMLFormElement>,id?:string) {
    event.preventDefault();setBusy(true);setError("");setMessage("");
    const form=event.currentTarget;
    const fields=Object.fromEntries(new FormData(form));
    if (id && event.nativeEvent instanceof SubmitEvent && event.nativeEvent.submitter instanceof HTMLButtonElement) {
      fields.decision=event.nativeEvent.submitter.value;
    }
    try {
      await api(resource,id?"PATCH":"POST",id?{...fields,id}:{...fields,action});
      form.reset();queue.refresh();setMessage(id?"Decision recorded.":"Request submitted.");
    } catch(issue) {setError(errorMessage(issue));}finally{setBusy(false);}
  }
  async function sendMail() {
    setBusy(true);setError("");setMessage("");
    try {
      const result=await api<{configured:boolean;delivered:number;pending:number}>("/api/student-records/workflow-mail","POST",{});
      setMessage(result.configured?`${result.delivered} sent. ${result.pending} pending.`:"Workflow email is currently disabled.");
    } catch(issue){setError(errorMessage(issue));}finally{setBusy(false);}
  }
  return <><Title heading="University requests" text="Submit requests and review their progress." action={canOffice&&
    <Button type="button" className="pw-btn-secondary" onClick={()=>{setOffice(!office);setError("");setMessage("");}}>{office?"My requests":"Academic office queue"}</Button>}/>
    <Feedback error>{error}</Feedback><Feedback>{message}</Feedback>
    {!office&&<Panel title="New request"><form className="pw-form pw-erp-inline" onSubmit={event=>void submit(event)}>
      <label>Request type<select value={action} onChange={event=>setAction(event.target.value as Action)}>{Object.entries(actions).filter(([value])=>value==="student-support"||canStudy&&value!=="student-profile")
        .map(([value,title])=><option value={value} key={value}>{title}</option>)}</select></label>
      {action==="student-support"&&<label>Subject<input name="subject" maxLength={120} required/></label>}
      {action==="student-record"&&<><DataState {...assessments} retry={assessments.refresh}/><label>Released assessment<select name="examId" required>
        <option value="">Choose an assessment</option>{assessments.data?.exams.filter(item=>item.mark!==null).map(item=><option value={item.id} key={item.id}>{item.code} · {item.name}</option>)}
      </select></label></>}
      {action==="student-transfer"&&<div className="pw-erp-fields"><label>Program<select name="programId" required value={program} onChange={event=>{setProgram(event.target.value);setBatch("");}}><option value="">Choose a program</option>{catalog.data?.programs?.map(row=><option key={row.id} value={row.id}>{row.title}</option>)}</select></label>
        <label>Batch<select name="batchId" value={batch} required onChange={event=>setBatch(event.target.value)}><option value="">Choose a batch</option>{catalog.data?.batches?.filter(row=>row.programId===program).map(row=><option key={row.id} value={row.id}>{row.title}</option>)}</select></label>
        <label>Semester<select name="semesterId" required><option value="">Choose a semester</option>{catalog.data?.semesters?.filter(row=>session&&row.sessionId===session).map(row=><option key={row.id} value={row.id}>{row.title}</option>)}</select></label></div>}
      <label>Request details<textarea name="reason" minLength={5} maxLength={1600} required/></label>
      <Button busy={busy}>Submit request</Button>
    </form></Panel>}
    <Panel title={office?"Academic approvals":"Request history"} action={queue.data?.canDecide&&<Button type="button" className="pw-btn-secondary" busy={busy} onClick={()=>void sendMail()}>Send pending emails</Button>}>
      <DataState {...queue} retry={queue.refresh}/>
      {queue.data?.items.length===0&&<Empty title="No requests" text={office?"New requests from your scope will appear here.":"Your submitted requests will appear here."}/>}
      {queue.data?.items.map(item=><article className="pw-erp-inline pw-request" key={item.id}>
        <div className="pw-actions"><strong>{actions[item.action]}</strong><span className="pw-chip">{item.status}</span><small>{formatDate(item.createdAt)}</small></div>
        {office&&<p>{item.name}</p>}
        <dl className="pw-erp-details">{Object.entries(item.proposal).map(([key,value])=><div key={key}><dt>{label(key.replace(/([A-Z])/g," $1"))}</dt><dd>{value}</dd></div>)}</dl>
        {item.resolution&&<p><strong>Decision notes</strong> {item.resolution}</p>}
        {queue.data?.canDecide&&item.status==="pending"&&<form className="pw-form" onSubmit={event=>void submit(event,item.id)}>
          <label>Decision notes<textarea name="resolution" maxLength={1500}/></label>
          {item.action==="student-record"&&<label>Corrected mark for approval<input name="correctedMark" type="number" min={0} step="0.01"/></label>}
          <div className="pw-actions"><Button busy={busy} name="decision" value="approved">Approve</Button><Button className="pw-btn-secondary" busy={busy} name="decision" value="declined">Decline</Button></div>
        </form>}
      </article>)}
    </Panel>
  </>;
}
