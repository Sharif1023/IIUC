"use client";
import { useState,type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight,BookOpen,GraduationCap,IdCard } from "lucide-react";
import { api,errorMessage,useResource } from "./api";
import { formatDate,initials,type User } from "./model";
import { Button,DataState,Empty,Feedback,Modal,Panel,Stat,Table,Title } from "./ui";

type Student = {id:string;name:string;email:string;studentNumber:string|null;status:string;program:string|null;programId:string|null;
  department:string|null;faculty:string|null;semester:string|null;semesterId:string|null;batch:string|null;batchId:string|null;applicationId:string|null};
type RecordDetail = {
  student:Student;profile:Record<string,string>;gpa:string|null;cgpa:string|null;
  history:{id:string;kind:string;title:string;detail:string;occurredOn:string;certificateReference:string|null}[];
  grades:{id:string;code:string;course:string;section:string;semester:string;status:string;points:string|null;attendance:number|null}[];
  exams:{id:string;name:string;code:string;startsAt:string|null;mark:string|null;maximum:string}[];
  fees:{id:string;code:string;minorUnits:string;currency:string}[];
  payments:{id:string;reference:string;direction:string;minorUnits:string;currency:string;postedAt:string}[];
  scholarships:{code:string;title:string;minorUnits:string;currency:string|null;semester:string}[];
  library:{id:string;title:string;dueAt:string}[];
  calendar:{id:string;title:string;kind:string;startsAt:string}[];
};
type Choice={id:string;code?:string;title:string;programId?:string;sessionId?:string};

const endpoint="/api/student-records/";
const profileLabels={birthDate:"Date of birth",phone:"Phone number",address:"Address",guardianName:"Guardian name",
  guardianPhone:"Guardian phone",emergencyName:"Emergency contact",emergencyPhone:"Emergency phone"};

function money(units:string,currency:string|null) {
  const amount=Number(units)/100;
  return currency ? `${currency} ${amount.toLocaleString("en",{minimumFractionDigits:2,maximumFractionDigits:2})}` : amount.toFixed(2);
}

function StudentCard({student}:{student:Student}) {
  return <div className="pw-id-card"><div><strong>Alderwick University</strong><p>Student identification</p></div>
    <span className="pw-avatar pw-avatar-big">{initials(student.name)}</span>
    <dl><dt>Name</dt><dd>{student.name}</dd><dt>Student ID</dt><dd>{student.studentNumber}</dd>
      <dt>Program</dt><dd>{student.program||"Pending"}</dd><dt>Batch</dt><dd>{student.batch||"Pending"}</dd>
      <dt>Status</dt><dd>{student.status}</dd></dl></div>;
}

function RecordSections({detail,own,canManage,onUpdated}:{detail:RecordDetail;own:boolean;canManage:boolean;onUpdated:()=>void}) {
  const {student,profile,grades,exams,history,fees,payments,scholarships,library,calendar}=detail;
  const [card,setCard]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function submit(event:FormEvent<HTMLFormElement>,type:"profile"|"record"|"status") {
    event.preventDefault();setBusy(true);setError("");
    const form=event.currentTarget, fields=Object.fromEntries(new FormData(form));
    try {
      if (type==="profile") await api(endpoint+"requests","POST",{action:"student-profile",reason:fields.reason,
        profile:Object.fromEntries(Object.keys(profileLabels).map(key=>[key,fields[key]]))});
      else if (type==="status") await api(endpoint+"directory","PATCH",{studentId:student.id,status:student.status==="active"?"leave":"active",reason:fields.reason});
      else await api(endpoint+"record","POST",{studentId:student.id,...fields});
      form.reset();onUpdated();
    } catch(issue){setError(errorMessage(issue));}finally{setBusy(false);}
  }
  return <><Feedback error>{error}</Feedback><Panel title="Student profile"
    action={student.studentNumber&&<Button type="button" className="pw-btn-secondary" onClick={()=>setCard(true)}><IdCard size={17}/> Student ID card</Button>}>
    <dl className="pw-erp-details">{Object.entries({Name:student.name,Email:student.email,"Student ID":student.studentNumber,
      Faculty:student.faculty,Department:student.department,Program:student.program,Batch:student.batch,Semester:student.semester,Status:student.status,
      ...Object.fromEntries(Object.entries(profileLabels).map(([key,label])=>[label,profile[key]]))}).map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value||"—"}</dd></div>)}</dl>
    {student.applicationId&&(own||canManage)&&<Link className="pw-text-link pw-erp-inline" href={`/api/admissions/${student.applicationId}/documents/photo`}>View admission photograph <ArrowRight size={15}/></Link>}
    {canManage&&(student.status==="active"||student.status==="leave")&&<details className="pw-erp-inline"><summary>Change academic status</summary>
      <form className="pw-form" onSubmit={event=>void submit(event,"status")}><label>Reason for status change<textarea name="reason" minLength={5} maxLength={1200} required/></label>
        <Button busy={busy}>{student.status==="active"?"Record leave":"Restore active status"}</Button></form></details>}
    {own&&<details className="pw-erp-inline"><summary>Request a profile change</summary><form className="pw-form" onSubmit={event=>void submit(event,"profile")}>
      <div className="pw-erp-fields">{Object.entries(profileLabels).map(([key,label])=><label key={key}>{label}<input name={key} type={key==="birthDate"?"date":key.toLowerCase().includes("phone")?"tel":"text"} defaultValue={profile[key]||""}/></label>)}</div>
      <label>Reason for change<textarea name="reason" required minLength={5} maxLength={1600}/></label><Button busy={busy}>Submit for approval</Button>
    </form></details>}
  </Panel>
  <Panel title="Course and attendance history"><Table title="Course history" columns={["Course","Section","Semester","Status","Grade points","Attendance"]}
    rows={grades.map(row=>({id:row.id,cells:[`${row.code} · ${row.course}`,row.section,row.semester,row.status,row.points||"—",row.attendance===null?"—":`${row.attendance}%`]}))}/></Panel>
  <Panel title="Examinations and results"><Table title="Examination history" columns={["Course","Assessment","Date","Released mark"]}
    rows={exams.map(row=>({id:row.id,cells:[row.code,row.name,row.startsAt?formatDate(row.startsAt):"—",row.mark===null?"—":`${row.mark} / ${row.maximum}`]}))}/></Panel>
  <Panel title="Official records"><Table title="Official record history" columns={["Type","Record","Date","Detail"]}
    rows={history.map(row=>({id:row.id,cells:[row.kind,row.title,formatDate(row.occurredOn),row.certificateReference?`${row.detail} · ${row.certificateReference}`:row.detail]}))}/>
    {canManage&&<details className="pw-erp-inline"><summary>Add an official record</summary><form className="pw-form" onSubmit={event=>void submit(event,"record")}>
      <label>Record type<select name="kind"><option value="academic">Academic</option><option value="disciplinary">Disciplinary</option><option value="transcript">Transcript</option><option value="certificate">Certificate</option><option value="status">Status</option></select></label>
      <label>Title<input name="title" maxLength={180} required/></label><label>Detail<textarea name="detail" maxLength={2000} required/></label>
      <Button busy={busy}>Save record</Button>
    </form></details>}
  </Panel>
  {(own||canManage)&&<><Panel title="Tuition, payments and scholarships">
    <Table title="Tuition fee rules" columns={["Fee","Amount"]} rows={fees.map(row=>({id:row.id,cells:[row.code,money(row.minorUnits,row.currency)]}))}/>
    <Table title="Payment history" columns={["Reference","Date","Type","Amount"]} rows={payments.map(row=>({id:row.id,cells:[row.reference,formatDate(row.postedAt),row.direction,money(row.minorUnits,row.currency)]}))}/>
    <Table title="Scholarship awards" columns={["Scholarship","Semester","Award"]} rows={scholarships.map(row=>({id:`${row.code}-${row.semester}`,cells:[row.title,row.semester,money(row.minorUnits,row.currency)]}))}/>
  </Panel><Panel title="Academic calendar"><Table title="Semester calendar" columns={["Event","Type","Date"]} rows={calendar.map(row=>({id:row.id,cells:[row.title,row.kind,formatDate(row.startsAt)]}))}/></Panel></>}
  {own&&<Panel title="Library" action={<Link href="/explore/library" className="pw-text-link">Library services <ArrowRight size={15}/></Link>}>
    <Table title="Current loans" columns={["Publication","Due"]} rows={library.map(row=>({id:row.id,cells:[row.title,formatDate(row.dueAt)]}))}/></Panel>}
  {card&&<Modal title="Student identification" onClose={()=>setCard(false)}><StudentCard student={student}/><Button type="button" onClick={()=>window.print()}>Print ID card</Button></Modal>}</>;
}

export function StudentWorkspace() {
  const resource=useResource<RecordDetail>(endpoint+"self");
  return <><Title heading="Student records" text="Your program, course history, released results and official records."/>
    <DataState {...resource} retry={resource.refresh}/>
    {resource.data&&<><div className="pw-stats"><Stat icon={GraduationCap} title="Current semester GPA" value={resource.data.gpa||"—"} href="/portal/student-records"/>
      <Stat icon={BookOpen} title="Cumulative GPA" value={resource.data.cgpa||"—"} href="/portal/student-records"/>
      <Stat icon={IdCard} title="Student requests" value="View" href="/portal/student-requests"/></div>
      <RecordSections detail={resource.data} own canManage={false} onUpdated={resource.refresh}/></>}
  </>;
}

function csvRows(source:string) {
  const rows:string[][]=[];
  let row:string[]=[],cell="",quoted=false;
  function pushRow(){row.push(cell);if(row.some(Boolean))rows.push(row);row=[];cell="";}
  for (let index=0;index<source.length;index++) {
    const symbol=source[index];
    if (symbol==='"') {
      if (quoted && source[index+1]==='"') {cell+='"';index++;} else quoted=!quoted;
    } else if (!quoted && symbol===",") {row.push(cell);cell="";}
    else if (!quoted && (symbol==="\n"||symbol==="\r")) {if(symbol==="\r"&&source[index+1]==="\n")index++;pushRow();}
    else cell+=symbol;
  }
  if (quoted) throw new Error("Close the quoted field in the CSV file.");
  pushRow();
  const header=rows.shift()?.map(name=>name.replace(/^\uFEFF/,"").trim());
  if (!header || !["name","email","programId","batchId","semesterId"].every(name=>header.includes(name))) throw new Error("Include name, email, programId, batchId and semesterId columns.");
  if (rows.some(values=>values.length!==header.length)) throw new Error("Each CSV row must have the same columns as its header.");
  return rows.map(values=>Object.fromEntries(header.map((name,index)=>[name,values[index]]).filter(([name,value])=>name!=="password"||value)));
}

export function StudentDirectory({user}:{user:User}) {
  const canManage=Boolean(user.permissions?.includes("academic.manage"));
  const [search,setSearch]=useState("");
  const [status,setStatus]=useState("");
  const [page,setPage]=useState(1);
  const [selected,setSelected]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [feedback,setFeedback]=useState("");
  const [program,setProgram]=useState("");
  const [batch,setBatch]=useState("");
  const [semester,setSemester]=useState("");
  const references=useResource<{programs:Choice[]}>('/api/academic/references');
  const batches=useResource<{items:Choice[]}>('/api/academic/batches');
  const semesters=useResource<{items:Choice[]}>('/api/academic/semesters');
  const scope={programs:references.data?.programs,batches:batches.data?.items,semesters:semesters.data?.items};
  const query=new URLSearchParams({q:search,status,page:String(page),programId:program,batchId:batch,semesterId:semester});
  const directory=useResource<{items:Student[];total:number;page:number}>(endpoint+"directory?"+query);
  const record=useResource<RecordDetail>(selected?endpoint+`record?studentId=${selected}`:null);
  async function save(event:FormEvent<HTMLFormElement>,bulk:boolean) {
    event.preventDefault();setBusy(true);setError("");setFeedback("");
    const form=event.currentTarget, values=new FormData(form);
    try {
      const file=values.get("csv");
      if (bulk && (!(file instanceof File)||file.size>100000)) throw new Error("Choose a CSV file smaller than 100 KB.");
      const single=Object.fromEntries([...values].filter(([key,value])=>key!=="password"||value));
      const students=bulk?csvRows(await (file as File).text()):[single];
      const result=await api<{items:unknown[]}>(endpoint+"directory","POST",{students});
      form.reset();directory.refresh();setFeedback(`${result.items.length} student record${result.items.length===1?"":"s"} saved.`);
    } catch(issue) {setError(errorMessage(issue));}finally{setBusy(false);}
  }
  if(selected)return <><Title heading="Student record" action={<Button className="pw-btn-secondary" onClick={()=>setSelected("")}>Back to directory</Button>}/>
    <DataState {...record} retry={record.refresh}/>{record.data&&<RecordSections detail={record.data} own={false} canManage={canManage} onUpdated={record.refresh}/>}</>;
  return <><Title heading="Student directory" text="Find student records by name, academic program, batch, semester or status."
    action={<a className="pw-btn pw-btn-secondary" href={endpoint+`export?${query}`}>Export CSV</a>}/>
    <Feedback error>{error}</Feedback><Feedback>{feedback}</Feedback>
    <Panel title="Students"><div className="pw-form pw-erp-inline"><div className="pw-erp-fields">
      <label>Name, email or student ID<input type="search" value={search} onChange={event=>{setSearch(event.target.value);setPage(1);}}/></label>
      <label>Program<select value={program} onChange={event=>{setProgram(event.target.value);setBatch("");setPage(1);}}><option value="">All programs</option>{scope.programs?.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
      <label>Batch<select value={batch} onChange={event=>{setBatch(event.target.value);setPage(1);}}><option value="">All batches</option>{scope.batches?.filter(item=>!program||item.programId===program).map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
      <label>Semester<select value={semester} onChange={event=>{setSemester(event.target.value);setPage(1);}}><option value="">All semesters</option>{scope.semesters?.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
      <label>Status<select value={status} onChange={event=>{setStatus(event.target.value);setPage(1);}}><option value="">All statuses</option>{["active","leave","completed","withdrawn"].map(value=><option key={value}>{value}</option>)}</select></label>
    </div></div><DataState {...directory} retry={directory.refresh}/>
    {directory.data&&<><Table title="Student directory" columns={["Student ID","Name","Program","Batch","Semester","Status","Record"]} rows={directory.data.items.map(row=>({id:row.id,cells:[row.studentNumber||"—",row.name,row.program||"—",row.batch||"—",row.semester||"—",row.status,
      <button type="button" key={row.id} className="pw-text-btn" onClick={()=>setSelected(row.id)}>Open record</button>]}))}/>
      <div className="pw-actions pw-erp-inline"><Button disabled={page===1} onClick={()=>setPage(page-1)}>Previous</Button>
        <span>Page {page}</span><Button disabled={page*30>=directory.data.total} onClick={()=>setPage(page+1)}>Next</Button></div></>}
    </Panel>
    {canManage&&<Panel title="Registration and import"><div className="pw-erp-inline">
      <details><summary>Register a student</summary><form className="pw-form" onSubmit={event=>void save(event,false)}>
        <div className="pw-erp-fields"><label>Full name<input name="name" required maxLength={100}/></label><label>Email<input name="email" type="email" required/></label>
          <label>Program<select name="programId" required><option value="">Choose a program</option>{scope.programs?.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
          <label>Batch<select name="batchId" required><option value="">Choose a batch</option>{scope.batches?.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
          <label>Semester<select name="semesterId" required><option value="">Choose a semester</option>{scope.semesters?.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
          <label>Initial password for a new account<input name="password" type="password" minLength={12} maxLength={128} autoComplete="new-password"/></label></div>
        <Button busy={busy}>Register student</Button>
      </form></details>
      <details><summary>Import CSV</summary><form className="pw-form" onSubmit={event=>void save(event,true)}>
        <p>Use the columns name, email, programId, batchId, semesterId and an initial password for new accounts.</p>
        <label>Student CSV file<input type="file" name="csv" accept=".csv,text/csv" required/></label><Button busy={busy}>Import students</Button>
      </form></details>
    </div></Panel>}
  </>;
}

export function AcademicOffice({user}:{user:User}) {
  const identity=user.roles.includes("dean")?"Faculty overview":user.roles.includes("department-head")?"Department overview":"Registrar overview";
  const result=useResource<{items:{id:string;department:string;faculty:string|null;programs:number;students:number;staff:number;courses:number;sections:number;registered:number;gpa:string|null}[]}>(endpoint+"academic-overview");
  return <><Title heading={identity} text="Academic records and activity within your assigned scope."/>
    <Panel title="Department statistics"><DataState {...result} retry={result.refresh}/>
    {result.data?.items.length===0&&<Empty title="No departments assigned" text="An academic administrator can assign your department or faculty."/>}
    {result.data&&<Table title="Department statistics" columns={["Department","Faculty","Programs","Students","Employees","Courses","Sections","Registrations","Average grade"]}
      rows={result.data.items.map(row=>({id:row.id,cells:[row.department,row.faculty||"—",row.programs,row.students,row.staff,row.courses,row.sections,row.registered,row.gpa||"—"]}))}/>}
    </Panel>
    <Panel title="Academic operations"><ul className="pw-link-list">{[["Student directory","students"],["Academic management","academics"],["Academic approvals","student-requests"],["Timetable","academics"]].map(([label,path])=><li key={label}><Link href={`/portal/${path}`}><BookOpen size={17}/><span>{label}</span><ArrowRight size={15}/></Link></li>)}</ul></Panel>
  </>;
}
