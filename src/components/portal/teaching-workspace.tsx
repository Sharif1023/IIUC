"use client";
import { useState,type FormEvent } from "react";
import Link from "next/link";
import { api,errorMessage,useResource } from "./api";
import { formatDate,type User } from "./model";
import { Button,DataState,Empty,Feedback,Panel,Table,Title } from "./ui";

const endpoint="/api/student-records/";
type Resource = {id:string;kind:string;title:string;instructions:string;resourceUrl:string|null;dueAt:string|null};
type Workspace = {
  sections:{id:string;code:string;course:string;section:string;semester:string;students:number}[];
  roster:{id:string;name:string;studentNumber:string|null;status:string;points:string|null}[];
  resources:Resource[];
  exams:{id:string;name:string;startsAt:string|null;maximum:string}[];
  marks:{examId:string;enrollmentId:string;mark:string;releasedAt:string|null}[];
  submissions:{resourceId:string;enrollmentId:string;title:string;name:string;body:string;submittedAt:string}[];
};

export function TeachingWorkspace({user}:{user:User}) {
  const canRelease=Boolean(user.permissions?.includes("academic.manage"));
  const [section,setSection]=useState("");
  const [editing,setEditing]=useState<Resource>();
  const [action,setAction]=useState("record-mark");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const data=useResource<Workspace>(endpoint+"teaching"+(section?`?sectionId=${encodeURIComponent(section)}`:""));
  const info=data.data;
  async function save(event:FormEvent<HTMLFormElement>,route:"teaching"|"assessments",preset?:string) {
    event.preventDefault();setBusy(true);setError("");setMessage("");
    const form=event.currentTarget,values=Object.fromEntries(new FormData(form));
    try {
      for (const field of ["dueAt","startsAt"]) if (values[field]) values[field]=new Date(String(values[field])).toISOString();
      await api(endpoint+route,"POST",{...values,sectionId:section,action:preset||action,...(route==="teaching"&&editing?{id:editing.id}:{})});
      setEditing(undefined);form.reset();data.refresh();setMessage("Changes saved.");
    } catch(issue) {setError(errorMessage(issue));} finally {setBusy(false);}
  }
  return <><Title heading="Teaching workspace" text="Manage materials, assignments, and assessments for your assigned sections."
    action={<Link href="/portal/academics" className="pw-text-link">Academic timetable</Link>}/>
    <Feedback error>{error}</Feedback><Feedback>{message}</Feedback><DataState {...data} retry={data.refresh}/>
    {info&&<Panel title="Assigned sections"><div className="pw-form pw-erp-inline"><label>Course section<select value={section}
      onChange={event=>{setSection(event.target.value);setEditing(undefined);}}><option value="">Choose a section</option>
      {info.sections.map(item=><option key={item.id} value={item.id}>{item.code} · {item.course} · {item.section} · {item.semester}</option>)}</select></label></div>
      {info.sections.length===0&&<Empty title="No assigned sections" text="Your academic office can assign your sections."/>}
    </Panel>}
    {info&&section&&<>
      <Panel title="Student roster"><Table title="Section roster" columns={["Student ID","Student","Registration","Grade points"]}
        rows={info.roster.map(row=>({id:row.id,cells:[row.studentNumber||"—",row.name,row.status,row.points||"—"]}))}/></Panel>
      <Panel title="Materials and assignments"><Table title="Teaching resources" columns={["Type","Title","Due date","Actions"]}
        rows={info.resources.map(row=>({id:row.id,cells:[row.kind,row.resourceUrl?<a key={row.id} href={row.resourceUrl}>{row.title}</a>:row.title,
          row.dueAt?formatDate(row.dueAt):"—",<button className="pw-text-btn" type="button" key={row.id} onClick={()=>setEditing(row)}>Edit</button>]}))}/>
        <form className="pw-form pw-erp-inline" key={editing?.id||"new"} onSubmit={event=>void save(event,"teaching")}>
          <div className="pw-erp-fields"><label>Type<select name="kind" defaultValue={editing?.kind||"material"}>
            <option value="material" disabled={editing?.kind==="assignment"}>Material</option><option value="assignment" disabled={editing?.kind==="material"}>Assignment</option></select></label>
          <label>Title<input name="title" defaultValue={editing?.title} required maxLength={160}/></label>
          <label>Link<input name="resourceUrl" defaultValue={editing?.resourceUrl||""}/></label><label>Due date and time<input name="dueAt" type="datetime-local"
            defaultValue={editing?.dueAt?new Date(Date.parse(editing.dueAt)-new Date(editing.dueAt).getTimezoneOffset()*60000).toISOString().slice(0,16):""}/></label></div>
          <label>Instructions<textarea name="instructions" defaultValue={editing?.instructions} maxLength={12000} required/></label>
          <div className="pw-actions"><Button busy={busy}>{editing?"Save changes":"Add resource"}</Button>
            {editing&&<Button type="button" className="pw-btn-secondary" onClick={()=>setEditing(undefined)}>Cancel edit</Button>}</div>
        </form></Panel>
      <Panel title="Assignment submissions"><Table title="Assignment submissions" columns={["Assignment","Student","Submission","Date"]}
        rows={info.submissions.map(row=>({id:`${row.resourceId}-${row.enrollmentId}`,cells:[row.title,row.name,row.body,formatDate(row.submittedAt)]}))}/></Panel>
      <Panel title="Assessments and grades">
        <form className="pw-form pw-erp-inline" onSubmit={event=>void save(event,"assessments","create-exam")}><div className="pw-erp-fields">
          <label>Assessment name<input name="name" required maxLength={120}/></label>
          <label>Scheduled date and time<input name="startsAt" type="datetime-local"/></label>
          <label>Maximum mark<input name="maximum" type="number" min="0.01" step="0.01" required/></label></div><Button busy={busy}>Create assessment</Button></form>
        <form className="pw-form pw-erp-inline" onSubmit={event=>void save(event,"assessments")}>
          <div className="pw-erp-fields"><label>Action<select value={action} onChange={event=>setAction(event.target.value)}><option value="record-mark">Record mark</option>
            {canRelease&&<><option value="release-mark">Release assessment mark</option><option value="release-grade">Release final course grade</option></>}</select></label>
            <label>Student<select name="enrollmentId" required><option value="">Choose a student</option>{info.roster.filter(row=>row.status!=="withdrawn").map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
            {action!=="release-grade"&&<label>Assessment<select name="examId" required><option value="">Choose an assessment</option>{info.exams.map(row=><option value={row.id} key={row.id}>{row.name} · {row.maximum}</option>)}</select></label>}
            {action==="record-mark"&&<label>Mark<input name="mark" type="number" min="0" step="0.01" required/></label>}
            {action==="release-grade"&&<label>Final grade points<input name="gradePoints" type="number" min="0" max="4" step="0.01" required/></label>}</div>
          <Button busy={busy}>Save assessment change</Button>
        </form>
        <Table title="Assessment marks" columns={["Assessment","Student","Mark","Visibility"]} rows={info.marks.map(row=>({id:`${row.examId}-${row.enrollmentId}`,
          cells:[info.exams.find(exam=>exam.id===row.examId)?.name||"Assessment",info.roster.find(student=>student.id===row.enrollmentId)?.name||"Student",row.mark,row.releasedAt?"Released":"Private"]}))}/>
      </Panel>
    </>}
  </>;
}

export function LearningWorkspace() {
  const resources=useResource<{items:(Resource&{courseCode:string;submission:string|null;canSubmit:boolean;submittedAt:string|null})[]}>(endpoint+"learning");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");
  async function submit(event:FormEvent<HTMLFormElement>,id:string) {
    event.preventDefault();setBusy(true);setError("");setMessage("");
    try {
      await api(endpoint+"learning","POST",{resourceId:id,answer:new FormData(event.currentTarget).get("answer")});
      resources.refresh();setMessage("Assignment submitted.");
    } catch(issue){setError(errorMessage(issue));}finally{setBusy(false);}
  }
  return <><Title heading="Course materials" text="Read your course materials and submit assignments."/>
    <Feedback error>{error}</Feedback><Feedback>{message}</Feedback><DataState {...resources} retry={resources.refresh}/>
    {resources.data?.items.length===0&&<Empty title="No teaching resources" text="Your enrolled courses have no materials or assignments yet."/>}
    {resources.data?.items.map(item=><Panel title={item.title} key={item.id} action={<span className="pw-chip">{item.courseCode}</span>}><div className="pw-erp-inline">
      <p>{item.instructions}</p>{item.resourceUrl&&<a className="pw-text-link" href={item.resourceUrl}>Open resource</a>}
      {item.dueAt&&<p>Due {formatDate(item.dueAt)}</p>}{item.submittedAt&&<p>Submitted {formatDate(item.submittedAt)}</p>}
      {item.kind==="assignment"&&item.canSubmit&&<form className="pw-form" onSubmit={event=>void submit(event,item.id)}>
        <label>Assignment response<textarea name="answer" defaultValue={item.submission||""} required minLength={3} maxLength={12000}/></label>
        <Button busy={busy}>{item.submission?"Update submission":"Submit assignment"}</Button>
      </form>}
    </div></Panel>)}
  </>;
}
