import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { erpAccess,requireAcademicManager,requireErpVersion } from "@/server/erp-scope";
import { academicOverview,readStudent,registerStudents,studentDirectory } from "@/server/erp-students";
import { learningResources,saveAssessment,saveTeachingResource,submitLearningAssignment,teachingWorkspace } from "@/server/erp-teaching";
import { addStudentRecord,decideStudentRequest,deliverErpMail,requestStudentChange,studentRequests,updateStudentStatus } from "@/server/erp-workflows";
import { handle,HttpError,json,readBody } from "@/server/http";

type Context={params:Promise<{resource:string}>};

function csvCell(value:string|null) {
  const text=value||"";
  const safe=/^\s*[=+\-@\t\r]/.test(text)?"'"+text:text;
  return '"'+safe.replaceAll('"','""')+'"';
}

export function GET(request:NextRequest,{params}:Context) {
  return handle(async()=>{
    const user=await requireUser(request);
    const {resource}=await params;
    await requireErpVersion(12);
    const access=await erpAccess(user),query=request.nextUrl.searchParams;
    switch(resource) {
      case "self":return json(await readStudent(user,access,user.id));
      case "record":return json(await readStudent(user,access,query.get("studentId")||""));
      case "directory":return json(await studentDirectory(access,query));
      case "academic-overview":return json(await academicOverview(access));
      case "requests":return json(await studentRequests(user,access,query.get("scope")));
      case "teaching":return json(await teachingWorkspace(user,access,query.get("sectionId")));
      case "learning":return json(await learningResources(user,access));
      case "export": {
        const {items}=await studentDirectory(access,query,true);
        const header=["Student ID","Name","Email","Program","Department","Faculty","Batch","Semester","Status"];
        const rows=items.map(row=>[row.studentNumber,row.name,row.email,row.program,row.department,row.faculty,row.batch,row.semester,row.status]);
        const csv=[header,...rows].map(row=>row.map(csvCell).join(",")).join("\r\n");
        return new Response(csv,{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":'attachment; filename="student-records.csv"',
          "Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
      }
      default:throw new HttpError(404,"Student records resource not found.");
    }
  });
}

export function POST(request:NextRequest,{params}:Context) {
  return handle(async()=>{
    const user=await requireUser(request);
    await requireErpVersion(12);
    const access=await erpAccess(user),body=await readBody(request);
    switch ((await params).resource) {
      case "directory":return json({items:await registerStudents(user,access,body)},201);
      case "record":return json(await addStudentRecord(user,access,body),201);
      case "requests":return json(await requestStudentChange(user,access,body),201);
      case "teaching":return json(await saveTeachingResource(user,access,body),201);
      case "assessments":return json(await saveAssessment(user,access,body),201);
      case "learning":return json(await submitLearningAssignment(user,access,body),201);
      case "workflow-mail": {
        requireAcademicManager(access);
        return json(await deliverErpMail());
      }
      default:throw new HttpError(404,"Student records resource not found.");
    }
  });
}

export function PATCH(request:NextRequest,{params}:Context) {
  return handle(async()=>{
    const user=await requireUser(request);
    await requireErpVersion(12);
    const access=await erpAccess(user),body=await readBody(request);
    switch ((await params).resource) {
      case "requests":return json(await decideStudentRequest(user,access,body));
      case "directory":return json(await updateStudentStatus(user,access,body));
      default:throw new HttpError(404,"Student records resource not found.");
    }
  });
}
