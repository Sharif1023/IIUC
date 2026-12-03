import { createHash } from "node:crypto";
import { and, asc, eq, inArray, lt, sql } from "drizzle-orm";
import { database } from "./db";
import { allPermissions, isPrivileged, legacyIdentityRoles } from "./identity-policy";
import { identityAccounts, identityRolePermissions, identityUserRoles } from "./schema-identity";
import { attempts,type Role } from "./schema";
import { HttpError } from "./http";

export type IdentityUser = { id:string; name:string; email:string; role:Role };
export type AccountView = IdentityUser & {
  permissions:string[]; roles:string[]; emailVerified:boolean; mfaEnabled:boolean; mfaAvailable:boolean;
};

export function tokenDigest(value:string) {
  return createHash("sha256").update(value).digest("hex");
}
export async function identityQuota(email:string,scope="login") {
  const db=await database();
  const window=Math.floor(Date.now()/(15*60*1000));
  const bucket=tokenDigest(scope+":"+email);
  await db.delete(attempts).where(lt(attempts.window,window));
  const [row]=await db.insert(attempts).values({bucket,window,count:1}).onConflictDoUpdate({
    target:[attempts.bucket,attempts.window],set:{count:sql`${attempts.count}+1`},
  }).returning({count:attempts.count});
  if (row.count>12) throw new HttpError(429,"Too many attempts. Try again after 15 minutes.");
  return {window,bucket};
}
export function emailRequired() {
  return process.env.AUTH_REQUIRE_EMAIL_VERIFICATION === "true";
}
export function authenticatorKey() {
  const key=process.env.AUTH_MFA_KEY;
  if (!key || !/^[A-Za-z0-9_-]{43}$/.test(key)) return null;
  const decoded=Buffer.from(key,"base64url");
  return decoded.length === 32 ? decoded : null;
}

export type IdentityTransaction = Parameters<Parameters<Awaited<ReturnType<typeof database>>["transaction"]>[0]>[0];

export async function establishIdentity(tx:IdentityTransaction,id:string,role:Role,verifiedAt:Date|null) {
  const [created]=await tx.insert(identityAccounts).values({userId:id,verifiedAt})
    .onConflictDoNothing().returning({userId:identityAccounts.userId});
  if (created) await tx.insert(identityUserRoles).values({userId:id,roleCode:legacyIdentityRoles[role]});
}

export async function capabilities(user:IdentityUser) {
  const db=await database();
  const [account]=await db.select().from(identityAccounts).where(eq(identityAccounts.userId,user.id)).limit(1);
  const assignments=await db.select({code:identityUserRoles.roleCode}).from(identityUserRoles)
    .where(eq(identityUserRoles.userId,user.id)).orderBy(asc(identityUserRoles.roleCode));
  const roles=account ? assignments.map(item=>item.code) : [legacyIdentityRoles[user.role]];
  const grants=roles.length && user.role !== "superadmin" ? await db.selectDistinct({code:identityRolePermissions.permissionCode})
    .from(identityRolePermissions).where(inArray(identityRolePermissions.roleCode,roles)).orderBy(asc(identityRolePermissions.permissionCode)) : [];
  const active=account?.status !== "suspended" && (!emailRequired() || !account || Boolean(account.verifiedAt));
  const permissions=active ? user.role === "superadmin" ? [...allPermissions] : grants.map(item=>item.code) : [];
  return {roles, permissions, account, active};
}

export async function accountView(user:IdentityUser, demo=false):Promise<AccountView> {
  const {roles,permissions,account}=await capabilities(user);
  return {...user,roles,permissions,emailVerified:!account || Boolean(account.verifiedAt),
    mfaEnabled:Boolean(account?.mfaSecret),mfaAvailable:!demo && Boolean(authenticatorKey()) && isPrivileged(permissions)};
}

export async function mfaUsed(tx:IdentityTransaction,id:string,previousStep:number) {
  const [updated]=await tx.update(identityAccounts).set({mfaLastStep:previousStep})
    .where(and(eq(identityAccounts.userId,id),eq(identityAccounts.status,"active")))
    .returning({id:identityAccounts.userId});
  return Boolean(updated);
}
