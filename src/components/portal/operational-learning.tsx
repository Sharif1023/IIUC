"use client";

import { useState, type FormEvent } from "react";
import { api, errorMessage, useResource } from "./api";
import { formatDate, label, type User } from "./model";
import { Button, DataState, Empty, Feedback, Modal, Panel, Table, Title } from "./ui";

const registration="/api/academic-registration/",attendance="/api/academic-attendance/";
type Term={id:string;title:string};
type RegistrationTerm=Term&{opensAt:string|null;closesAt:string|null;registrationOpen:boolean;creditLimit:string};
type Section={id:string;courseCode:string;title:string;credits:string;sectionCode:string;capacity:number|null;enrolled:number;
  teacher:string|null;missingPrerequisites:string[];currentStatus:string|null};
type Enrollment={id:string;sectionId:string;semesterId:string;courseCode:string;sectionCode:string;title:string;credits:string;semester:string;
  status:string;studentName:string;enrolledAt:string;changes:{action:string;date:string}[]};
type RegistrationRequest={id:string;kind:string;reason:string;status:string;courseCode:string;sectionCode:string;studentName:string;semester:string};
type RegistrationData={semesters:RegistrationTerm[];term:RegistrationTerm|null;sections:Section[];history:Enrollment[];requests:RegistrationRequest[];
  student:{programId:string|null}|null};
type RequestDialog={title:string;fields:Record<string,unknown>;options:{value:string;label:string}[];selectLabel:string;selectKey:string};

function useAction(refresh:()=>void) {
  const [busy,setBusy]=useState(false),[problem,setProblem]=useState(""),[message,setMessage]=useState("");
  async function run(path:string,method:string,body:unknown,confirmation:string) {
    setBusy(true);setProblem("");setMessage("");
    try {await api(path,method,body);setMessage(confirmation);refresh();return true;}
    catch(error) {setProblem(errorMessage(error));return false;}
    finally {setBusy(false);}
  }
  return {busy,problem,message,run};
}

function ActionFeedback({action}:{action:ReturnType<typeof useAction>}) {
  return <><Feedback error>{action.problem}</Feedback><Feedback>{action.message}</Feedback></>;
}

function RequestForm({config,onClose,save}:{config:RequestDialog;onClose:()=>void;save:(body:unknown)=>Promise<void>}) {
  const [problem,setProblem]=useState(""),[busy,setBusy]=useState(false);
  async function send(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    setBusy(true);setProblem("");
    try {
      await save({...config.fields,reason:String(form.get("reason")),[config.selectKey]:String(form.get(config.selectKey))});
      onClose();
    } catch(error) {setProblem(errorMessage(error));}
    finally {setBusy(false);}
  }
  return <Modal title={config.title} onClose={()=>{if(!busy)onClose();}}>
    <form className="pw-form" onSubmit={send}>
      <label>{config.selectLabel}<select name={config.selectKey} required disabled={busy}>
        {config.options.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}
      </select></label>
      <label>Reason<textarea name="reason" rows={3} minLength={4} maxLength={700} required disabled={busy}/></label>
      <Feedback error>{problem}</Feedback><div className="pw-actions"><Button busy={busy} type="submit">Send request</Button></div>
    </form>
  </Modal>;
}

function TermSelect({terms,value,onChange}:{terms:Term[];value:string;onChange:(id:string)=>void}) {
  return <label>Semester<select value={value} onChange={event=>onChange(event.target.value)}>
    <option value="">Latest available semester</option>{terms.map(term=><option key={term.id} value={term.id}>{term.title}</option>)}
  </select></label>;
}

function DecisionButtons({busy,decide}:{busy:boolean;decide:(decision:"approved"|"declined")=>void}) {
  return <div className="pw-actions"><Button type="button" busy={busy} onClick={()=>decide("approved")}>Approve</Button>
    <Button type="button" className="pw-btn-out" disabled={busy} onClick={()=>decide("declined")}>Decline</Button></div>;
}

export function CourseRegistration({user}:{user:User}) {
  const officer=Boolean(user.permissions?.includes("academic.manage"));
  const [termId,setTermId]=useState(""),[selection,setSelection]=useState<string[]>([]),[dialog,setDialog]=useState<RequestDialog|null>(null);
  const resource=useResource<RegistrationData>(registration+"workspace"+(termId?`?semesterId=${encodeURIComponent(termId)}`:""));
  const action=useAction(resource.refresh);
  const board=resource.data;
  const activeCredits=board?.history.filter(item=>item.semesterId===board.term?.id&&["enrolled","completed"].includes(item.status))
    .reduce((sum,item)=>sum+Number(item.credits),0)??0;
  const selectedCredits=board?.sections.filter(section=>selection.includes(section.id)).reduce((sum,section)=>sum+Number(section.credits),0)??0;
  const request=(sectionId:string,drop=false)=>setDialog({title:drop?"Request a course drop":"Request course registration",fields:{sectionId},selectLabel:"Request type",selectKey:"kind",
    options:drop?[{value:"drop",label:"Drop this section"}]:[{value:"add",label:"Add this section"},{value:"special",label:"Special registration"}]});
  async function submit() {
    if (!board?.term||!selection.length) return;
    if (await action.run(registration+"enrollments","POST",{semesterId:board.term.id,sectionIds:selection},"Course registration saved.")) setSelection([]);
  }
  return <>
    <Title heading="Course registration" text={officer?"Review course requests and semester registration records.":"Choose sections in your approved curriculum and track your registrations."}/>
    <ActionFeedback action={action}/>
    <Panel title="Semester"><div className="pw-form pw-profile"><TermSelect terms={board?.semesters??[]} value={termId} onChange={value=>{setTermId(value);setSelection([]);}}/>
      {board?.term&&<p className="pw-hint">{board.term.registrationOpen?"Registration is open.":"Registration is closed."}
        {board.term.opensAt&&board.term.closesAt?` ${formatDate(board.term.opensAt)} to ${formatDate(board.term.closesAt)}.`:" Registration dates are pending."}
        {!officer?` Credits registered ${activeCredits}, selected ${selectedCredits}, limit ${Number(board.term.creditLimit)}.`:""}</p>}
    </div></Panel>
    <DataState {...resource} retry={resource.refresh}/>
    {board&&<>
      <Panel title={officer?"Section capacity report":"Available sections"} action={!officer&&<Button busy={action.busy} disabled={!selection.length||!board.term?.registrationOpen} onClick={()=>void submit()}>Submit registration</Button>}>
        {!board.sections.length?<Empty title="No sections available" text={!officer&&!board.student?.programId?"Your student record needs an academic program before you can register.":"There are no matching active sections this semester."}/>:
          <Table title="Available sections" columns={["Course","Section","Credits","Seats","Instructor",officer?"Enrolled":"Registration"]} rows={board.sections.map(section=>{
            const unavailable=!board.term?.registrationOpen||section.missingPrerequisites.length>0||section.currentStatus==="enrolled"||section.currentStatus==="completed"||
              section.capacity!==null&&section.enrolled>=section.capacity;
            return {id:section.id,cells:[<div key="course"><strong>{section.courseCode}</strong><small>{section.title}</small></div>,section.sectionCode,Number(section.credits),
              section.capacity===null?"Uncapped":`${section.enrolled} / ${section.capacity}`,section.teacher??"Unassigned",officer?section.enrolled:
              <div key="action"><label><input type="checkbox" checked={selection.includes(section.id)} disabled={unavailable||action.busy}
                onChange={event=>setSelection(previous=>event.target.checked?[...previous,section.id]:previous.filter(id=>id!==section.id))}/>{` Select ${section.courseCode} ${section.sectionCode}`}</label>
                {section.missingPrerequisites.length>0&&<small>Prerequisites needed: {section.missingPrerequisites.join(", ")}</small>}
                {section.currentStatus==="enrolled"||section.currentStatus==="completed"?<small>{label(section.currentStatus)}</small>:
                  <button className="pw-text-btn" type="button" onClick={()=>request(section.id)}>Request add or exception</button>}</div>]};
          })}/>}
      </Panel>
      <Panel title={officer?"Registration report":"Registered courses and history"}>
        {!board.history.length?<Empty title="No registrations recorded"/>:<Table title="Registration history" columns={["Course","Semester","Status","Registered",officer?"Student":"History and action"]}
          rows={board.history.map(item=>({id:item.id,cells:[`${item.courseCode} ${item.sectionCode} · ${item.title}`,item.semester,label(item.status),formatDate(item.enrolledAt),
            officer?item.studentName:<div key="events">{item.changes.map((change,index)=><small key={`${change.date}-${index}`}>{label(change.action)} · {formatDate(change.date)}</small>)}
              {item.status==="enrolled"&&<button className="pw-text-btn" type="button" onClick={()=>request(item.sectionId,true)}>Request drop</button>}</div>]}))}/>}
      </Panel>
      <Panel title="Registration requests">
        {!board.requests.length?<Empty title="No registration requests"/>:<Table title="Registration requests" columns={["Course","Type and reason","Status","Requested by","Decision"]}
          rows={board.requests.map(item=>({id:item.id,cells:[`${item.courseCode} ${item.sectionCode} · ${item.semester}`,<div key="reason"><strong>{label(item.kind)}</strong><small>{item.reason}</small></div>,label(item.status),item.studentName,
            officer&&item.status==="pending"?<DecisionButtons key="decision" busy={action.busy} decide={decision=>void action.run(registration+"requests","PATCH",{id:item.id,decision},`Request ${decision}.`)}/>:"—"]}))}/>}
      </Panel>
    </>}
    {dialog&&<RequestForm config={dialog} onClose={()=>setDialog(null)} save={async body=>{await api(registration+"requests","POST",body);resource.refresh();}}/>}
  </>;
}

const presenceChoices=["present","absent","late","excused"];
type AttendanceSession={id:string;sectionId:string;date:string;sessionNumber:number;status:string;teacherPresence:string|null};
type AttendanceData={semesters:Term[];semesterId:string|null;threshold:string|null;sections:{id:string;courseCode:string;title:string;sectionCode:string;canRecord:boolean}[];
  sessions:(AttendanceSession&{courseCode:string;sectionCode:string;teacherName:string|null})[];
  marks:{enrollmentId:string;sessionId:string;date:string;sessionNumber:number;courseCode:string;sectionCode:string;status:string;studentName:string;canCorrect:boolean}[];
  statistics:{enrollmentId:string;courseCode:string;sectionCode:string;studentName:string;present:number;required:number;percentage:string|null}[];
  requests:{id:string;status:string;action:string;courseCode:string;date:string;requesterName:string;reason:string;proposedStatus:string|null}[]};
type RosterData={session:AttendanceSession;roster:{enrollmentId:string;name:string;studentNumber:string|null;status:string|null}[];canRecord:boolean;
  history:{id:string;enrollmentId:string|null;previousStatus:string|null;nextStatus:string;changedAt:string;actor:string}[]};

const options=presenceChoices.map(value=>({value,label:label(value)}));
const dhakaDate=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Dhaka",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());

function RosterPanel({sessionId,onClose,onUpdated}:{sessionId:string;onClose:()=>void;onUpdated:()=>void}) {
  const resource=useResource<RosterData>(attendance+`roster?sessionId=${encodeURIComponent(sessionId)}`);
  const action=useAction(()=>{resource.refresh();onUpdated();});
  const record=resource.data;
  async function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!record) return;
    const data=new FormData(event.currentTarget);
    const markEntries=record.roster.flatMap(row=>data.get(row.enrollmentId)?[{enrollmentId:row.enrollmentId,status:data.get(row.enrollmentId)}]:[]);
    await action.run(attendance+"roster","PATCH",{sessionId,marks:markEntries,teacherPresence:data.get("teacher")||undefined},"Attendance saved.");
  }
  return <Modal title="Session roster" onClose={()=>{if(!action.busy)onClose();}}>
    <DataState {...resource} retry={resource.refresh}/><ActionFeedback action={action}/>
    {record&&<><p>{record.session.date} · Session {record.session.sessionNumber} · {label(record.session.status)}</p>
      {record.canRecord?<form className="pw-form" onSubmit={save}>
        <label>Instructor presence<select name="teacher" defaultValue={record.session.teacherPresence??""}><option value="">Select presence</option>{options.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
        {record.roster.map(row=><label key={row.enrollmentId}>{row.name}{row.studentNumber?` · ${row.studentNumber}`:""}<select name={row.enrollmentId} defaultValue={row.status??""}>
          <option value="">Unrecorded</option>{options.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}</select></label>)}
        <div className="pw-actions"><Button type="submit" busy={action.busy}>Save attendance</Button><Button type="button" className="pw-btn-out" disabled={action.busy}
          onClick={()=>void action.run(attendance+"requests","POST",{sessionId,kind:"submit"},"Attendance submitted for approval.")}>Submit saved attendance</Button></div>
      </form>:<Table title="Session roster" columns={["Student","Attendance"]} rows={record.roster.map(row=>({id:row.enrollmentId,cells:[row.name,row.status?label(row.status):"Unrecorded"]}))}/>}
      {record.history.length>0&&<Table title="Attendance change history" columns={["Record","Previous","Current","Recorded by","Date"]} rows={record.history.map(row=>({id:row.id,
        cells:[row.enrollmentId?record.roster.find(person=>person.enrollmentId===row.enrollmentId)?.name??"Student":"Instructor",row.previousStatus?label(row.previousStatus):"Unrecorded",label(row.nextStatus),row.actor,formatDate(row.changedAt)]}))}/>}
    </>}
  </Modal>;
}

export function AttendanceWorkspace({user}:{user:User}) {
  const officer=Boolean(user.permissions?.includes("academic.manage"));
  const [semesterId,setSemesterId]=useState(""),[month,setMonth]=useState(""),[roster,setRoster]=useState<string|null>(null),[dialog,setDialog]=useState<RequestDialog|null>(null);
  const query=new URLSearchParams();
  if(semesterId) query.set("semesterId",semesterId);
  if(month) query.set("month",month);
  const resource=useResource<AttendanceData>(attendance+`workspace?${query}`);
  const action=useAction(resource.refresh);
  const board=resource.data;
  const teaching=board?.sections.filter(section=>section.canRecord)??[];
  async function create(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();const data=new FormData(event.currentTarget);
    await action.run(attendance+"sessions","POST",{sectionId:data.get("sectionId"),date:data.get("date")},"Class session created.");
  }
  async function threshold(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();const data=new FormData(event.currentTarget);
    await action.run(attendance+"threshold","PATCH",{semesterId:board?.semesterId,percentage:Number(data.get("percentage"))},"Attendance threshold saved.");
  }
  return <>
    <Title heading="Attendance" text="View course attendance, recorded sessions, and correction requests."/>
    <ActionFeedback action={action}/>
    <Panel title="Attendance period"><div className="pw-form pw-profile"><TermSelect terms={board?.semesters??[]} value={semesterId} onChange={setSemesterId}/>
      <label>Month<input type="month" value={month} onChange={event=>setMonth(event.target.value)}/></label>
      {month&&<button className="pw-text-btn" type="button" onClick={()=>setMonth("")}>Clear month filter</button>}</div></Panel>
    <DataState {...resource} retry={resource.refresh}/>
    {board&&<>
      {teaching.length>0&&<Panel title="Create class session"><form className="pw-form pw-profile" onSubmit={create}>
        <label>Assigned section<select name="sectionId" required>{teaching.map(section=><option key={section.id} value={section.id}>{section.courseCode} {section.sectionCode} · {section.title}</option>)}</select></label>
        <label>Session date<input name="date" type="date" defaultValue={dhakaDate()} max={dhakaDate()} required/></label><div><Button type="submit" busy={action.busy}>Create session</Button></div>
      </form></Panel>}
      {officer&&board.semesterId&&<Panel title="Short attendance alerts"><form className="pw-form pw-profile" key={board.semesterId} onSubmit={threshold}>
        <label>Minimum attendance percentage<input type="number" min="0" max="100" step="0.01" name="percentage" defaultValue={board.threshold??""} required/></label><div><Button type="submit" busy={action.busy}>Save threshold</Button></div>
      </form></Panel>}
      {(board.sessions.length>0||teaching.length>0||officer)&&<Panel title="Class sessions">
        {!board.sessions.length?<Empty title="No sessions in this period"/>:<Table title="Class sessions" columns={["Section","Date","Instructor","Instructor attendance","Status","Roster"]}
          rows={board.sessions.map(session=>({id:session.id,cells:[`${session.courseCode} ${session.sectionCode}`,`${session.date} · Session ${session.sessionNumber}`,session.teacherName??"Unassigned",
            session.teacherPresence?label(session.teacherPresence):"Unrecorded",label(session.status),<button key="open" className="pw-text-btn" type="button" onClick={()=>setRoster(session.id)}>Open roster</button>]}))}/>}
      </Panel>}
      <Panel title={month?"Monthly attendance report":"Semester attendance report"}>
        {!board.statistics.length?<Empty title="No approved attendance in this period"/>:<Table title="Attendance totals" columns={["Section","Student","Present or late","Required","Attendance"]}
          rows={board.statistics.map(item=>({id:item.enrollmentId,cells:[`${item.courseCode} ${item.sectionCode}`,item.studentName,item.present,item.required,item.percentage===null?"—":`${Number(item.percentage)}%`]}))}/>}
      </Panel>
      <Panel title="Attendance records">
        {!board.marks.length?<Empty title="No approved attendance records"/>:<Table title="Attendance records" columns={["Section","Date","Student","Status","Action"]}
          rows={board.marks.map(item=>({id:`${item.sessionId}:${item.enrollmentId}`,cells:[`${item.courseCode} ${item.sectionCode}`,`${item.date} · Session ${item.sessionNumber}`,item.studentName,label(item.status),
            item.canCorrect?<button key="correct" className="pw-text-btn" type="button" onClick={()=>setDialog({title:"Request attendance correction",
              fields:{kind:"correction",sessionId:item.sessionId,enrollmentId:item.enrollmentId},selectLabel:"Proposed attendance status",selectKey:"status",options:options.filter(option=>option.value!==item.status)})}>Request correction</button>:"—"]}))}/>}
      </Panel>
      <Panel title="Attendance requests">
        {!board.requests.length?<Empty title="No attendance requests"/>:<Table title="Attendance requests" columns={["Section","Submitted by","Reason","Status","Decision"]}
          rows={board.requests.map(item=>({id:item.id,cells:[`${item.courseCode} · ${item.date}`,item.requesterName,<div key="reason"><strong>{item.proposedStatus?`Change to ${label(item.proposedStatus)}`:"Session approval"}</strong><small>{item.reason}</small></div>,
            label(item.status),officer&&item.status==="pending"?<DecisionButtons key="decision" busy={action.busy} decide={decision=>void action.run(attendance+"requests","PATCH",{id:item.id,decision},`Attendance request ${decision}.`)}/>:"—"]}))}/>}
      </Panel>
    </>}
    {roster&&<RosterPanel sessionId={roster} onClose={()=>setRoster(null)} onUpdated={resource.refresh}/>}
    {dialog&&<RequestForm config={dialog} onClose={()=>setDialog(null)} save={async body=>{await api(attendance+"requests","POST",body);resource.refresh();}}/>}
  </>;
}
