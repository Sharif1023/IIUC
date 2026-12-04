import type { NextRequest } from "next/server";
import { admissionScope } from "@/server/applications";
import { admissionLetter,admissionWorkspace,scheduleAdmissionTest } from "@/server/admission-workspace";
import { requireUser } from "@/server/auth";
import { acceptAdmission,createAdmissionIntake,createAdmissionSession,declineAdmission,offerAdmission,publishAdmissionSession,
  publishAdmissionResults,recordAdmissionPayment,saveAdmissionApplication,scoreAdmissionApplication,startAdmissionApplication,
  submitAdmissionApplication,updateAdmissionWaitlist,verifyAdmissionDocument } from "@/server/erp-admissions";
import { requireErpVersion } from "@/server/erp-scope";
import { handle,HttpError,json,readBody,uuid } from "@/server/http";
import { getUserPermissions } from "@/server/identity";

type Context={params:Promise<{resource:string}>};

export function GET(request:NextRequest,{params}:Context) {
  return handle(async()=>{
    const user=await requireUser(request);
    await requireErpVersion(10);
    const {resource}=await params;
    const query=request.nextUrl.searchParams;
    if (resource==="workspace") {
      return json(await admissionWorkspace(user,await admissionScope(user,query.get("scope"))));
    }
    if (resource==="admit-card" || resource==="offer-letter") {
      await admissionScope(user,"own");
      return admissionLetter(user,uuid(query.get("id")||""),resource);
    }
    throw new HttpError(404,"Admissions resource not found.");
  });
}

export function POST(request:NextRequest,{params}:Context) {
  return handle(async()=>{
    const user=await requireUser(request);
    await requireErpVersion(10);
    const {resource}=await params;
    if (resource==="payment") {
      const permissions=await getUserPermissions(user.id);
      if (!(permissions.includes("finance.transactions") || permissions.includes("finance.manage"))) throw new HttpError(403,"Payment recording requires finance access.");
      return json(await recordAdmissionPayment(user,await readBody(request)));
    }
    if (resource==="apply" || resource==="submit" || resource==="accept") {
      await admissionScope(user,"own",true);
      const body=await readBody(request);
      if (resource==="apply") return json(await startAdmissionApplication(user,body),201);
      if (resource==="submit") return json(await submitAdmissionApplication(user,body));
      return json(await acceptAdmission(user,body));
    }
    await admissionScope(user,"review",true);
    const body=await readBody(request);
    switch(resource) {
      case "sessions":return json(await createAdmissionSession(user,body),201);
      case "intakes":return json(await createAdmissionIntake(user,body),201);
      case "publish":return json(await publishAdmissionSession(user,body));
      case "test":return json(await scheduleAdmissionTest(user,body));
      case "verify-document":return json(await verifyAdmissionDocument(user,body));
      case "score":return json(await scoreAdmissionApplication(user,body));
      case "waitlist":return json(await updateAdmissionWaitlist(user,body));
      case "results":return json(await publishAdmissionResults(user,body));
      case "offer":return json(await offerAdmission(user,body));
      case "decline":return json(await declineAdmission(user,body));
      default:throw new HttpError(404,"Admissions resource not found.");
    }
  });
}

export function PATCH(request:NextRequest,{params}:Context) {
  return handle(async()=>{
    const user=await requireUser(request);
    await requireErpVersion(10);
    if ((await params).resource!=="application") throw new HttpError(404,"Admissions resource not found.");
    await admissionScope(user,"own",true);
    return json(await saveAdmissionApplication(user,await readBody(request)));
  });
}
