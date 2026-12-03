import { randomBytes,randomUUID } from "node:crypto";
import { and,eq,gt,isNull,lt } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { database,demoEnabled } from "./db";
import { emailField,field,HttpError } from "./http";
import { establishIdentity,identityQuota,tokenDigest } from "./identity-store";
import { hashPassword } from "./password";
import { getSettings } from "./site-settings";
import { audit,sessions,users } from "./schema";
import { credentialTokens,identityAccounts,type CredentialPurpose } from "./schema-identity";

const checkToken=/^[a-f0-9]{64}$/;
const ttl={"password-reset":30*60_000,"email-verification":24*60*60_000};
const neutral={ok:true};
function secureUrl(raw:string|undefined) {
  if (!raw) return null;
  try {
    const url=new URL(raw);
    return url.protocol==="https:" && !url.username && !url.password ? url : null;
  } catch {return null;}
}
function mailMode(request:NextRequest) {
  const endpoint=secureUrl(process.env.AUTH_MAIL_WEBHOOK_URL);
  const origin=secureUrl(process.env.APP_ORIGIN);
  const secret=process.env.AUTH_MAIL_WEBHOOK_SECRET;
  if (endpoint && origin && secret) return {endpoint,origin,secret};
  if (process.env.AUTH_DEMO_DELIVERY==="true" && demoEnabled() && !process.env.DATABASE_URL) {
    return {endpoint:null,origin:new URL(request.nextUrl.origin),secret:null};
  }
  return null;
}

export function requireCredentialDelivery(request:NextRequest) {
  if (!mailMode(request)) {
    throw new HttpError(503,"Email verification is temporarily unavailable. Please try again later.");
  }
}

export async function dispatchCredential(request:NextRequest,email:string,purpose:CredentialPurpose) {
  await identityQuota(email,purpose);
  const delivery=mailMode(request);
  if (!delivery) return neutral;
  const db=await database();
  const [user]=await db.select({id:users.id,demo:users.demo,status:identityAccounts.status,verifiedAt:identityAccounts.verifiedAt})
    .from(users).leftJoin(identityAccounts,eq(identityAccounts.userId,users.id)).where(eq(users.email,email)).limit(1);
  if (!user || user.status==="suspended" || (user.demo && !demoEnabled()) ||
      (purpose==="email-verification" && (!user.status || user.verifiedAt))) return neutral;

  const token=randomBytes(32).toString("hex");
  await db.transaction(async tx=>{
    await tx.delete(credentialTokens).where(lt(credentialTokens.expiresAt,new Date()));
    await tx.insert(credentialTokens).values({userId:user.id,purpose,digest:tokenDigest(token),expiresAt:new Date(Date.now()+ttl[purpose])});
  });
  const link=new URL(purpose==="password-reset" ? "/account/reset" : "/account/verify",delivery.origin);
  link.hash=new URLSearchParams({token}).toString();
  if (!delivery.endpoint) return {ok:true,demoLink:link.pathname+link.hash};
  try {
    const {emailFrom}=await getSettings();
    const response=await fetch(delivery.endpoint,{
      method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+delivery.secret},
      body:JSON.stringify({to:email,template:purpose,link:link.href,...(emailFrom?{from:emailFrom}:{})}),redirect:"error",signal:AbortSignal.timeout(7000),
    });
    if (!response.ok) console.error("Account email delivery failed", {status:response.status});
  } catch {console.error("Account email delivery did not complete.");}
  return neutral;
}

export async function requestCredential(request:NextRequest,body:Record<string,unknown>,purpose:CredentialPurpose) {
  return dispatchCredential(request,emailField(body),purpose);
}

export async function consumeCredential(body:Record<string,unknown>,purpose:CredentialPurpose) {
  const token=field(body,"token",64,64,false);
  if (!checkToken.test(token)) throw new HttpError(400,"The link is invalid or expired.");
  const digest=tokenDigest(token);
  const db=await database();
  const valid=and(eq(credentialTokens.digest,digest),eq(credentialTokens.purpose,purpose),
    isNull(credentialTokens.consumedAt),gt(credentialTokens.expiresAt,new Date()));
  const [candidate]=await db.select({userId:credentialTokens.userId}).from(credentialTokens).where(valid);
  if (!candidate) throw new HttpError(400,"The link is invalid or expired.");
  const hash=purpose==="password-reset" ? await hashPassword(field(body,"password",128,8,false)) : null;
  await db.transaction(async tx=>{
    const [user]=await tx.select().from(users).where(eq(users.id,candidate.userId)).for("update");
    if (!user) throw new HttpError(400,"The link is invalid or expired.");
    await establishIdentity(tx,user.id,user.role,new Date());
    const [account]=await tx.select().from(identityAccounts).where(eq(identityAccounts.userId,user.id)).for("update");
    if (account.status!=="active" || (user.demo && !demoEnabled())) throw new HttpError(400,"The link is invalid or expired.");
    const [used]=await tx.update(credentialTokens).set({consumedAt:new Date()}).where(valid).returning({digest:credentialTokens.digest});
    if (!used) throw new HttpError(400,"The link is invalid or expired.");
    if (hash) {
      await tx.update(users).set({passwordHash:hash}).where(eq(users.id,user.id));
      await tx.delete(sessions).where(eq(sessions.userId,user.id));
    } else {
      await tx.update(identityAccounts).set({verifiedAt:new Date()}).where(eq(identityAccounts.userId,user.id));
    }
    await tx.update(credentialTokens).set({consumedAt:new Date()})
      .where(and(eq(credentialTokens.userId,user.id),eq(credentialTokens.purpose,purpose),isNull(credentialTokens.consumedAt)));
    await tx.insert(audit).values({id:randomUUID(),actorId:user.id,resourceId:user.id,action:"identity."+purpose});
  });
  return neutral;
}
