import { randomUUID } from "node:crypto";
import { asc, count, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import type { User } from "./auth";
import { database } from "./db";
import { legacyIdentityRoles } from "./identity-policy";
import { establishIdentity, type IdentityTransaction } from "./identity-store";
import { emailField, field, HttpError, uuid } from "./http";
import { hashPassword } from "./password";
import { audit, sessions, users, type Role } from "./schema";
import { identityAccounts, identityPermissions, identityRolePermissions, identityRoles, identityUserRoles, loginHistory } from "./schema-identity";

const userFields = {id:users.id,name:users.name,email:users.email,role:users.role,demo:users.demo,createdAt:users.createdAt,
  status:identityAccounts.status,verifiedAt:identityAccounts.verifiedAt,mfaSecret:identityAccounts.mfaSecret};

function accountSummary(record:Pick<typeof users.$inferSelect,"id"|"name"|"email"|"role"|"demo"|"createdAt"> & {
  status?:string|null; verifiedAt?:Date|null; mfaSecret?:string|null
}, roles:string[]) {
  const {id,name,email,role,demo,createdAt,status,verifiedAt,mfaSecret}=record;
  return {id,name,email,role,demo,createdAt,status:status ?? "active",emailVerified:!status || Boolean(verifiedAt),
    mfaEnabled:Boolean(mfaSecret),roles:status ? roles : [legacyIdentityRoles[role]]};
}

export async function adminUsers(query:string,page:number) {
  const db=await database();
  const conditions=query ? or(ilike(users.name,"%"+query+"%"),ilike(users.email,"%"+query+"%")) : undefined;
  const [rows,[total]]=await Promise.all([
    db.select(userFields).from(users).leftJoin(identityAccounts,eq(users.id,identityAccounts.userId)).where(conditions)
      .orderBy(asc(users.name),asc(users.id)).limit(100).offset((page-1)*100),
    db.select({count:count()}).from(users).where(conditions),
  ]);
  const assignments=rows.length ? await db.select().from(identityUserRoles)
    .where(inArray(identityUserRoles.userId,rows.map(user=>user.id))) : [];
  return {items:rows.map(entry=>accountSummary(entry,assignments.filter(grant=>grant.userId===entry.id).map(grant=>grant.roleCode))),total:total.count,page};
}

const rolePriority:Role[]=["teacher","department","admin","exam","finance","hr","library","applicant","student"];
function legacyRole(codes:string[]):Role {
  return rolePriority.find(role=>codes.includes(legacyIdentityRoles[role])) ?? "student";
}
function readList(value:unknown,label:string) {
  if (!Array.isArray(value) || value.length > 100 ||
      value.some(item=>typeof item!=="string" || !/^[a-z][a-z0-9.-]{0,60}$/.test(item))) {
    throw new HttpError(400,"Provide valid "+label+".");
  }
  return [...new Set(value as string[])];
}
function requireIdentityOwner(actor:User) {
  if (actor.role!=="superadmin") throw new HttpError(403,"The super administrator manages identity changes.");
}
async function validateAssignments(tx:IdentityTransaction,codes:string[]) {
  if (!codes.length) throw new HttpError(400,"Assign at least one role.");
  if (codes.includes("superadmin")) throw new HttpError(403,"Super administrator accounts are provisioned through the server.");
  const known=await tx.select().from(identityRoles);
  if (codes.some(code=>!known.some(role=>role.code===code))) throw new HttpError(400,"An assigned role does not exist.");
}
async function assignRoles(tx:IdentityTransaction,userId:string,codes:string[],actorId:string) {
  await tx.delete(identityUserRoles).where(eq(identityUserRoles.userId,userId));
  await tx.insert(identityUserRoles).values(codes.map(roleCode=>({userId,roleCode,assignedBy:actorId})));
  if (codes.includes("student")) {
    await tx.execute(sql`INSERT INTO students(user_id) VALUES (${userId}) ON CONFLICT DO NOTHING`);
  }
  if (codes.some(code=>code!=="student"&&code!=="applicant")) {
    await tx.execute(sql`INSERT INTO employees(user_id) VALUES (${userId}) ON CONFLICT DO NOTHING`);
  }
}

export async function createAdminUser(actor:User,body:Record<string,unknown>) {
  requireIdentityOwner(actor);
  const codes=readList(body.roles,"role assignments");
  const email=emailField(body);
  if (email.endsWith("@demo.example.test")) throw new HttpError(400,"Use an institutional email address.");
  const name=field(body,"name",100);
  const passwordHash=await hashPassword(field(body,"password",128,12,false));
  return (await database()).transaction(async tx=>{
    await validateAssignments(tx,codes);
    const id=randomUUID(), role=legacyRole(codes);
    const [record]=await tx.insert(users).values({id,name,email,passwordHash,role}).returning();
    await establishIdentity(tx,id,role,null);
    await assignRoles(tx,id,codes,actor.id);
    await tx.insert(audit).values({id:randomUUID(),actorId:actor.id,action:"identity.user-create",resourceId:id});
    return accountSummary({...record,status:"active"},codes);
  });
}

export async function updateAdminUser(actor:User,id:string,body:Record<string,unknown>) {
  requireIdentityOwner(actor);
  uuid(id);
  if (actor.id===id) throw new HttpError(403,"Manage your own account through your profile.");
  const name=body.name===undefined ? undefined : field(body,"name",100);
  const status=body.status;
  if (status!==undefined && status!=="active" && status!=="suspended") {
    throw new HttpError(400,"Choose active or suspended as the account status.");
  }
  const codes=body.roles===undefined ? undefined : readList(body.roles,"role assignments");
  if (name===undefined && status===undefined && codes===undefined) throw new HttpError(400,"Provide an account change.");
  return (await database()).transaction(async tx=>{
    const [target]=await tx.select().from(users).where(eq(users.id,id)).for("update").limit(1);
    if (!target) throw new HttpError(404,"Account not found.");
    if (target.role==="superadmin") throw new HttpError(403,"Super administrator accounts are managed through the server.");
    if (codes) await validateAssignments(tx,codes);
    await establishIdentity(tx,id,target.role,new Date());
    if (name!==undefined) await tx.update(users).set({name}).where(eq(users.id,id));
    if (status) await tx.update(identityAccounts).set({status}).where(eq(identityAccounts.userId,id));
    if (status==="suspended" || codes) await tx.delete(sessions).where(eq(sessions.userId,id));
    if (codes) await assignRoles(tx,id,codes,actor.id);
    const [record]=await tx.select(userFields).from(users).innerJoin(identityAccounts,eq(users.id,identityAccounts.userId)).where(eq(users.id,id));
    const assignments=await tx.select().from(identityUserRoles).where(eq(identityUserRoles.userId,id));
    await tx.insert(audit).values({id:randomUUID(),actorId:actor.id,action:"identity.user-update",resourceId:id});
    return accountSummary(record,assignments.map(grant=>grant.roleCode));
  });
}

export async function adminRoles() {
  const db=await database();
  const [roles,permissions,grants]=await Promise.all([
    db.select().from(identityRoles).orderBy(asc(identityRoles.name)),
    db.select().from(identityPermissions).orderBy(asc(identityPermissions.code)),
    db.select().from(identityRolePermissions).orderBy(asc(identityRolePermissions.permissionCode)),
  ]);
  return {roles:roles.map(role=>({...role,permissions:grants.filter(grant=>grant.roleCode===role.code).map(grant=>grant.permissionCode)})),permissions};
}

export async function updateRolePermissions(actor:User,code:string,body:Record<string,unknown>) {
  requireIdentityOwner(actor);
  if (code==="superadmin") throw new HttpError(403,"This permission set is managed through the server.");
  const permissions=readList(body.permissions,"permissions");
  return (await database()).transaction(async tx=>{
    const [role]=await tx.select().from(identityRoles).where(eq(identityRoles.code,code)).for("update").limit(1);
    if (!role) throw new HttpError(404,"Role not found.");
    const all=await tx.select().from(identityPermissions);
    if (permissions.some(permission=>!all.some(item=>item.code===permission))) throw new HttpError(400,"A permission does not exist.");
    await tx.delete(identityRolePermissions).where(eq(identityRolePermissions.roleCode,code));
    if (permissions.length) await tx.insert(identityRolePermissions).values(permissions.map(permissionCode=>({roleCode:code,permissionCode})));
    await tx.insert(audit).values({id:randomUUID(),actorId:actor.id,action:"identity.role-permissions:"+code,resourceId:actor.id});
    return {...role,permissions};
  });
}

export async function adminLoginHistory() {
  return (await database()).select({id:loginHistory.id,userId:loginHistory.userId,name:users.name,
    outcome:loginHistory.outcome,occurredAt:loginHistory.occurredAt})
    .from(loginHistory).leftJoin(users,eq(users.id,loginHistory.userId))
    .orderBy(desc(loginHistory.occurredAt),desc(loginHistory.id)).limit(100);
}
