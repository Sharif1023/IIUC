"use client";

import { useState, type FormEvent } from "react";
import { api, errorMessage, useResource } from "./api";
import type { User } from "./model";
import { Button, DataState, Empty, Feedback, Modal, Panel, Table, Title } from "./ui";

type Row = Record<string,unknown> & {id:string};
type Rows = {items:Row[]};
type Options = Record<string,Row[]>;
type Overview = {managed:boolean;global:boolean;approve:boolean;stats:Record<string,number>|null;student:Record<string,unknown>|null;calendar:Row[]};
type Option = {label:string;value:string};
type Field = {key:string;label:string;type?:string;options?:Option[];source?:string;optional?:boolean;fixed?:boolean};
type Definition = {label:string;global?:boolean;fields:Field[];columns:[string,string][]};
type Membership = {courseCode:string;term:string;courseType:string};

const options = (values:string[]):Option[] => values.map(value=>({value,label:value.charAt(0).toUpperCase()+value.slice(1)}));
const weekdays = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
const dayOptions = weekdays.map((label,index)=>({label,value:String(index+1)}));
const dateFields:Field[] = [{key:"startsOn",label:"Start date",type:"date"},{key:"endsOn",label:"End date",type:"date"}];
const title:Field = {key:"title",label:"Title"};
const code:Field = {key:"code",label:"Code",fixed:true};
const periodColumns:[string,string][] = [["code","Code"],["title","Title"],["startsOn","Starts"],["endsOn","Ends"]];
const typeChoices=options(["core","elective"]);

const definitions:Record<string,Definition> = {
  years:{label:"Academic years",global:true,fields:[code,title,...dateFields],columns:periodColumns},
  sessions:{label:"Academic sessions",global:true,fields:[code,title,{key:"yearId",label:"Academic year",source:"years",fixed:true},...dateFields],columns:[...periodColumns,["year","Academic year"]]},
  semesters:{label:"Semesters and registration",global:true,fields:[code,title,{key:"sessionId",label:"Academic session",source:"sessions",fixed:true},
    {key:"termCode",label:"Term code"},...dateFields,{key:"registrationOpensAt",label:"Registration opens (your local time)",type:"datetime-local",optional:true},
    {key:"registrationClosesAt",label:"Registration closes (your local time)",type:"datetime-local",optional:true},{key:"creditLimit",label:"Credit limit",type:"decimal"}],
    columns:[...periodColumns,["session","Session"],["registrationOpensAt","Registration opens"],["registrationClosesAt","Registration closes"],["creditLimit","Credit limit"]]},
  batches:{label:"Batches",fields:[code,title,{key:"programId",label:"Program",source:"programs",fixed:true},{key:"sessionId",label:"Academic session",source:"sessions",fixed:true}],
    columns:[["code","Code"],["title","Title"],["program","Program"],["session","Session"]]},
  courses:{label:"Courses",fields:[code,title,{key:"departmentId",label:"Department",source:"departments"},{key:"credits",label:"Credits",type:"decimal"},
    {key:"courseType",label:"Course type",options:typeChoices},{key:"status",label:"Status",options:options(["active","inactive"])},
    {key:"description",label:"Description",type:"textarea",optional:true},{key:"learningOutcomes",label:"Learning outcomes (one per line)",type:"lines",optional:true},
    {key:"prerequisites",label:"Prerequisites",source:"courseCodes",type:"multiple",optional:true}],
    columns:[["code","Code"],["title","Course"],["department","Department"],["credits","Credits"],["courseType","Type"],["status","Status"],["prerequisites","Prerequisites"]]},
  curricula:{label:"Curriculum versions",fields:[title,{key:"programId",label:"Program",source:"programs",fixed:true},{key:"effectiveOn",label:"Effective date",type:"date",optional:true},
    {key:"creditRequirement",label:"Required credits",type:"decimal"}],columns:[["program","Program"],["title","Curriculum"],["version","Version"],["status","Status"],["creditRequirement","Required credits"],["effectiveOn","Effective date"],["courses","Courses"]]},
  sections:{label:"Course sections",fields:[{key:"sectionCode",label:"Section code",fixed:true},{key:"courseCode",label:"Course",source:"courseCodes",fixed:true},
    {key:"semesterId",label:"Semester",source:"semesters",fixed:true},{key:"teacherId",label:"Teacher",source:"teachers",optional:true},{key:"capacity",label:"Capacity",type:"number"}],
    columns:[["course","Course"],["sectionCode","Section"],["semester","Semester"],["teacher","Teacher"],["capacity","Capacity"],["enrolled","Enrolled"]]},
  classrooms:{label:"Classrooms",fields:[code,{key:"name",label:"Room name"},{key:"campusId",label:"Campus",source:"campuses",fixed:true},
    {key:"capacity",label:"Seats",type:"number"},{key:"active",label:"Room status",options:[{label:"Active",value:"true"},{label:"Inactive",value:"false"}]}],
    columns:[["campus","Campus"],["code","Code"],["name","Room"],["capacity","Seats"],["active","Active"]]},
  schedules:{label:"Section scheduling",fields:[{key:"sectionId",label:"Section",source:"sections",fixed:true},{key:"classroomId",label:"Classroom",source:"classrooms"},
    {key:"weekday",label:"Day",options:dayOptions},{key:"startsAt",label:"Starts",type:"time"},{key:"endsAt",label:"Ends",type:"time"}],
    columns:[["course","Course"],["sectionCode","Section"],["semester","Semester"],["weekday","Day"],["startsAt","Starts"],["endsAt","Ends"],["room","Room"],["teacher","Teacher"]]},
  calendar:{label:"Academic calendar",global:true,fields:[title,{key:"semesterId",label:"Semester",source:"semesters",fixed:true},
    {key:"kind",label:"Type",options:options(["registration","class","examination","holiday","event","deadline"])},
    {key:"startsAt",label:"Starts (your local time)",type:"datetime-local"},{key:"endsAt",label:"Ends (your local time)",type:"datetime-local"},
    {key:"description",label:"Description",type:"textarea",optional:true}],columns:[["title","Event"],["kind","Type"],["semester","Semester"],["startsAt","Starts"],["endsAt","Ends"],["description","Description"]]},
  programs:{label:"Program credit systems",fields:[{key:"creditSystem",label:"Credit system",options:options(["credit-hours","ects","institutional"])}],
    columns:[["title","Program"],["creditSystem","Credit system"]]},
  affiliations:{label:"Academic staff affiliations",global:true,fields:[{key:"facultyId",label:"Faculty",source:"faculties",optional:true},
    {key:"departmentId",label:"Department",source:"departments",optional:true}],columns:[["name","Employee"],["faculty","Faculty"],["department","Department"]]},
};

function asOptions(rows:Row[],source:string):Option[] {
  return rows.map(row=>{
    if (source==="sections") return {value:row.id,label:`${row.courseCode} ${row.sectionCode} · ${row.semester}`};
    if (source==="courseCodes") return {value:String(row.code),label:`${row.code} · ${row.title}`};
    return {value:row.id,label:String(row.title??row.name??row.code??"Academic record")};
  });
}

function viewValue(key:string,value:unknown) {
  if (key==="weekday") return weekdays[Number(value)-1]??"—";
  if (typeof value==="boolean") return value?"Yes":"No";
  if (Array.isArray(value)) return value.length ? (key==="courses" ? String(value.length) : value.join(", ")) : "—";
  if (typeof value==="string" && value.includes("T") && (key.endsWith("At") || key.endsWith("On"))) {
    const date=new Date(value);
    if (Number.isFinite(date.getTime())) return date.toLocaleString();
  }
  return value==null || value==="" ? "—" : String(value);
}

function initialValue(field:Field,row:Row|null) {
  const value=row?.[field.key];
  if (field.type==="datetime-local" && value) {
    const date=new Date(String(value));
    if (Number.isFinite(date.getTime())) return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
  }
  if (field.type==="lines" && Array.isArray(value)) return value.join("\n");
  const defaults:Record<string,string>={creditLimit:"18",status:"active",courseType:"core",active:"true",kind:"event"};
  return value==null ? defaults[field.key]??"" : String(value);
}

function AcademicRecordForm({resource,row,sources,onClose,onSave}:{resource:string;row:Row|null;sources:Options;onClose:()=>void;onSave:()=>void}) {
  const definition=definitions[resource];
  const [members,setMembers]=useState<Membership[]>(Array.isArray(row?.courses) ? row.courses as Membership[] : []);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const editable=definition.fields.filter(field=>!(row&&field.fixed&&row[field.key]));
  const courseOptions=asOptions(sources.courseCodes??[],"courseCodes");
  const memberChange=(index:number,update:Partial<Membership>)=>setMembers(current=>current.map((member,position)=>position===index?{...member,...update}:member));
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);setError("");
    try {
      const data=new FormData(event.currentTarget);
      const body:Record<string,unknown>=row?{id:row.id}:{};
      if (row&&resource==="schedules") body.sectionId=row.sectionId;
      for (const item of editable) {
        const value=String(data.get(item.key)??"").trim();
        if (item.key==="active") body[item.key]=value==="true";
        else if (item.type==="datetime-local"&&value) body[item.key]=new Date(value).toISOString();
        else if (item.type==="multiple") body[item.key]=data.getAll(item.key);
        else if (item.type==="lines") body[item.key]=value.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
        else body[item.key]=value;
      }
      if (resource==="curricula") body.courses=members;
      await api(`/api/academic/${resource}`,"POST",body);
      onSave();
    } catch (issue) {setError(errorMessage(issue));}
    finally {setBusy(false);}
  }
  return <Modal title={row?`Edit ${String(row.title??row.name??row.sectionCode??row.code??"academic record")}`:`Add · ${definition.label}`} onClose={()=>{if(!busy)onClose();}}>
    <form className="pw-form" onSubmit={submit}>
      {editable.map(item=>{
        const choices=item.options ?? (item.source?asOptions(sources[item.source]??[],item.source):undefined);
        const value=initialValue(item,row);
        return <label key={item.key}>{item.label}{choices?
          <select name={item.key} required={!item.optional} multiple={item.type==="multiple"}
            defaultValue={item.type==="multiple"?(Array.isArray(row?.[item.key])?(row[item.key] as string[]):[]):value}>
            {item.type!=="multiple"&&<option value="">{item.optional?"None":"Choose an option"}</option>}
            {choices.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}
          </select> : item.type==="textarea"||item.type==="lines" ? <textarea name={item.key} defaultValue={value} rows={4} required={!item.optional}/>
            : <input name={item.key} type={item.type==="decimal"?"number":item.type??"text"} step={item.type==="decimal"?"0.1":undefined} defaultValue={value} required={!item.optional}/>}
        </label>;
      })}
      {resource==="curricula"&&<fieldset className="pw-form"><legend>Courses by term</legend>
        {members.map((member,index)=><div className="pw-form" key={index}>
          <label>Course<select required value={member.courseCode} onChange={event=>memberChange(index,{courseCode:event.target.value})}>
            <option value="">Choose a course</option>{courseOptions.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}
          </select></label>
          <label>Term<input required value={member.term} onChange={event=>memberChange(index,{term:event.target.value})}/></label>
          <label>Type<select value={member.courseType} onChange={event=>memberChange(index,{courseType:event.target.value})}>
            {typeChoices.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}
          </select></label>
          <Button type="button" className="pw-btn-out" onClick={()=>setMembers(current=>current.filter((_,position)=>position!==index))}>Remove course</Button>
        </div>)}
        <Button type="button" className="pw-btn-out" onClick={()=>setMembers(current=>[...current,{courseCode:"",term:"",courseType:"core"}])}>Add course</Button>
      </fieldset>}
      <Feedback error>{error}</Feedback><Button type="submit" busy={busy}>Save</Button>
    </form>
  </Modal>;
}

function ClassroomAvailability({semesters}:{semesters:Row[]}) {
  const [query,setQuery]=useState<string|null>(null);
  const data=useResource<Rows>(query);
  function check(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params=new URLSearchParams();
    for (const [key,value] of new FormData(event.currentTarget)) params.set(key,String(value));
    const url=`/api/academic/classrooms?${params}`;
    if (url===query) data.refresh(); else setQuery(url);
  }
  return <Panel title="Room availability"><div className="pw-profile"><form className="pw-form" onSubmit={check}>
    <label>Semester<select name="semester" required><option value="">Choose a semester</option>{asOptions(semesters,"semesters").map(item=><option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
    <label>Day<select name="weekday" defaultValue="1">{dayOptions.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
    <label>Starts<input type="time" name="startsAt" required/></label><label>Ends<input type="time" name="endsAt" required/></label>
    <Button type="submit">Check availability</Button>
  </form><DataState {...data} retry={data.refresh}/></div>
  {data.data && (data.data.items.length ? <Table title="Classroom availability" columns={["Campus","Room","Seats","Available"]}
    rows={data.data.items.map(row=>({id:row.id,cells:[String(row.campus),String(row.name),String(row.capacity),row.available?"Yes":"No"]}))}/>
    : <Empty title="No classrooms registered"/>)}
  </Panel>;
}

export function AcademicWorkspace({user}:{user:User}) {
  const overview=useResource<Overview>("/api/academic/overview");
  const [semester,setSemester]=useState("");
  const [department,setDepartment]=useState("");
  const [selection,setSelection]=useState("courses");
  const [editor,setEditor]=useState<{row:Row|null}|null>(null);
  const [confirm,setConfirm]=useState<{action:string;row:Row}|null>(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const managed=overview.data?.managed;
  const refs=useResource<Options>(managed?"/api/academic/references":null);
  const semesterRows=useResource<Rows>(managed?"/api/academic/semesters":null);
  const yearRows=useResource<Rows>(managed&&selection==="sessions"?"/api/academic/years":null);
  const sessionRows=useResource<Rows>(managed&&["batches","semesters"].includes(selection)?"/api/academic/sessions":null);
  const sectionRows=useResource<Rows>(managed&&selection==="schedules"?"/api/academic/sections":null);
  const roomRows=useResource<Rows>(managed&&selection==="schedules"?"/api/academic/classrooms":null);
  const courseRows=useResource<Rows>(managed&&["courses","sections","curricula"].includes(selection)?"/api/academic/courses":null);
  const timetable=useResource<Rows>(overview.data?`/api/academic/timetable?${new URLSearchParams({semester,department})}`:null);
  const records=useResource<Rows>(managed&&selection!=="programs"?`/api/academic/${selection}`:null);
  const items=selection==="programs"?refs.data?.programs:records.data?.items;
  const selectedDefinition=definitions[selection];
  const visible=Object.entries(definitions).filter(([key,definition])=>!definition.global||overview.data?.global||key==="classrooms");
  const sources={...refs.data,semesters:semesterRows.data?.items??[],years:yearRows.data?.items??[],sessions:sessionRows.data?.items??[],
    sections:sectionRows.data?.items??[],classrooms:roomRows.data?.items??[],courseCodes:courseRows.data?.items??[]};
  const refresh=()=>{records.refresh();timetable.refresh();overview.refresh();refs.refresh();semesterRows.refresh();courseRows.refresh();};
  const complete=()=>{setEditor(null);setConfirm(null);setMessage("Academic record saved.");refresh();};
  async function submitAction() {
    if(!confirm)return;
    setBusy(true);setError("");
    try {
      await api(`/api/academic/${selection}`,"POST",{id:confirm.row.id,sectionId:confirm.row.sectionId,action:confirm.action});
      complete();
    } catch (issue) {setError(errorMessage(issue));}
    finally {setBusy(false);}
  }
  return <><Title heading="Academic workspace" text={user.name}/>
    <DataState {...overview} retry={overview.refresh}/>
    {overview.data?.stats&&<Panel title="Academic overview"><Table title="Academic totals" columns={["Measure","Total"]}
      rows={Object.entries(overview.data.stats).map(([label,value])=>({id:label,cells:[label.charAt(0).toUpperCase()+label.slice(1),value]}))}/></Panel>}
    {overview.data?.student&&<Panel title="Credit progress"><div className="pw-profile">
      <p>{String(overview.data.student.program??"Program pending")}</p>
      <p>{String(overview.data.student.completedCredits)} completed credits{overview.data.student.requiredCredits?` of ${overview.data.student.requiredCredits} required`:""}</p>
    </div></Panel>}
    {overview.data&&<Panel title="Class timetable">
      {managed&&<div className="pw-profile"><div className="pw-form">
        <label>Semester<select value={semester} onChange={event=>setSemester(event.target.value)}><option value="">All semesters</option>
          {asOptions(sources.semesters,"semesters").map(item=><option key={item.value} value={item.value}>{item.label}</option>)}
        </select></label>
        <label>Department<select value={department} onChange={event=>setDepartment(event.target.value)}><option value="">All assigned departments</option>
          {asOptions(refs.data?.departments??[],"departments").map(item=><option key={item.value} value={item.value}>{item.label}</option>)}
        </select></label>
      </div></div>}
      <DataState {...timetable} retry={timetable.refresh}/>
      {timetable.data&&(timetable.data.items.length?<Table title="Class timetable" columns={definitions.schedules.columns.map(([,label])=>label)}
        rows={timetable.data.items.map(row=>({id:row.id,cells:definitions.schedules.columns.map(([key])=>viewValue(key,row[key]))}))}/>
        :<Empty title="No class meetings scheduled"/>)}
    </Panel>}
    {overview.data&&<Panel title="Upcoming academic calendar">
      {overview.data.calendar.length?<Table title="Upcoming academic calendar" columns={["Event","Semester","Starts","Ends"]}
        rows={overview.data.calendar.map(row=>({id:row.id,cells:[String(row.title),String(row.semester),viewValue("startsAt",row.startsAt),viewValue("endsAt",row.endsAt)]}))}/>
        :<Empty title="No upcoming academic events"/>}
    </Panel>}
    {managed&&<><Panel title="Manage academic records" action={selection!=="affiliations"&&selection!=="programs"&&(selection!=="classrooms"||overview.data?.global)?
      <Button onClick={()=>{setMessage("");setEditor({row:null});}}>Add record</Button>:undefined}>
      <div className="pw-profile"><div className="pw-form"><label>Record type<select value={selection} onChange={event=>{setSelection(event.target.value);setMessage("");}}>
        {visible.map(([key,definition])=><option key={key} value={key}>{definition.label}</option>)}
      </select></label></div><Feedback>{message}</Feedback></div>
      <DataState {...refs} retry={refs.refresh}/><DataState {...records} retry={records.refresh}/>
      {items&&(items.length?<Table title={selectedDefinition.label} columns={[...selectedDefinition.columns.map(([,label])=>label),"Actions"]}
        rows={items.map(row=>({id:row.id,cells:[...selectedDefinition.columns.map(([key])=>viewValue(key,row[key])),
          <div className="pw-actions" key="controls">
            {(selection!=="curricula"||row.status==="draft")&&(selection!=="classrooms"||overview.data?.global)&&
              <Button type="button" className="pw-btn-out" onClick={()=>setEditor({row})}>Edit</Button>}
            {selection==="curricula"&&overview.data?.approve&&!row.catalogManaged&&row.status!=="archived"&&
              <Button type="button" className="pw-btn-out" onClick={()=>{setError("");setConfirm({row,action:row.status==="draft"?"approve":"archive"});}}>
                {row.status==="draft"?"Approve":"Archive"}</Button>}
            {selection==="schedules"&&<Button type="button" className="pw-btn-out" onClick={()=>{setError("");setConfirm({row,action:"remove"});}}>Remove</Button>}
          </div>,
        ]}))}/>:<Empty title={`No ${selectedDefinition.label.toLowerCase()} to display`}/>)}
    </Panel><ClassroomAvailability semesters={sources.semesters}/></>}
    {editor&&<AcademicRecordForm resource={selection} row={editor.row} sources={sources} onClose={()=>setEditor(null)} onSave={complete}/>}
    {confirm&&<Modal title={`${confirm.action.charAt(0).toUpperCase()+confirm.action.slice(1)} academic record`} onClose={()=>{if(!busy)setConfirm(null);}}>
      <p>{confirm.action==="remove"?"Remove this meeting from the class timetable?":`${confirm.action==="approve"?"Approve":"Archive"} this curriculum version?`}</p>
      <Feedback error>{error}</Feedback><Button type="button" busy={busy} onClick={()=>void submitAction()}>Confirm</Button>
    </Modal>}
  </>;
}
