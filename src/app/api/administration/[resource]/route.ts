import type { NextRequest } from "next/server";
import { administrationDashboard, auditLog } from "@/server/administration";
import { getUserPermissions, requirePermission } from "@/server/identity";
import { handle, HttpError, json, readBody } from "@/server/http";
import { getHomepage, getNavigation, getSettings, updateHomepage, updateNavigation, updateSettings } from "@/server/site-settings";

export const dynamic = "force-dynamic";
type Context={params:Promise<{resource:string}>};
const readPermissions:Record<string,string> = {
  dashboard:"admin.dashboard.read",settings:"settings.read",navigation:"settings.read",homepage:"settings.read",audit:"audit.read",
};

export function GET(request:NextRequest,{params}:Context) {
  return handle(async()=>{
    const {resource}=await params;
    if (!Object.hasOwn(readPermissions,resource)) throw new HttpError(404,"Administration resource not found.");
    const user=await requirePermission(request,readPermissions[resource]);
    const query=request.nextUrl.searchParams;
    switch(resource) {
      case "dashboard":return json(await administrationDashboard(user,await getUserPermissions(user.id)));
      case "settings":return json({settings:await getSettings()});
      case "navigation":return json({menus:await getNavigation()});
      case "homepage":return json({sections:await getHomepage()});
      case "audit":return json(await auditLog({page:query.get("page"),action:query.get("action")}));
      default:throw new HttpError(404,"Administration resource not found.");
    }
  });
}

export function PATCH(request:NextRequest,{params}:Context) {
  return handle(async()=>{
    const user=await requirePermission(request,"settings.write");
    const {resource}=await params;
    const body=await readBody(request);
    switch(resource) {
      case "settings":return json({settings:await updateSettings(user.id,body)});
      case "navigation":return json({menus:await updateNavigation(user.id,body.menus)});
      case "homepage":return json({sections:await updateHomepage(user.id,body.sections??[],body.remove??[])});
      default:throw new HttpError(404,"This administration resource cannot be updated.");
    }
  });
}

