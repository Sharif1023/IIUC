import { randomBytes, randomUUID } from "node:crypto";
import { and, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import type { NextRequest, NextResponse } from "next/server";
import { database, demoEnabled } from "./db";
import { attempts, notifications, sessions, users, type Role } from "./schema";
import { emailField, field, HttpError, json } from "./http";
import { hashPassword, verifyPassword } from "./password";
import { accountView, emailRequired, establishIdentity, mfaUsed, tokenDigest as digest } from "./identity-store";
import { verifyAuthenticator } from "./identity-otp";
import { identityAccounts, loginHistory, type LoginOutcome } from "./schema-identity";

const cookieName = "university_session";
const maxAge = 60 * 60 * 8;
const userFields = { id:users.id, name:users.name, email:users.email, role:users.role };
export type User = {id:string; name:string; email:string; role:Role};
const cookieOptions = {
  httpOnly:true, sameSite:"lax" as const, path:"/",
  secure: process.env.SESSION_COOKIE_SECURE === undefined ? process.env.NODE_ENV === "production" : process.env.SESSION_COOKIE_SECURE === "true",
};
export async function currentUser(request:NextRequest):Promise<User|null> {
  return currentUserFromToken(request.cookies.get(cookieName)?.value);
}
export async function currentUserFromToken(token:string|undefined):Promise<User|null> {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const [user] = await (await database()).select(userFields).from(sessions)
    .innerJoin(users,eq(users.id,sessions.userId))
    .leftJoin(identityAccounts,eq(identityAccounts.userId,users.id))
    .where(and(eq(sessions.digest,digest(token)),gt(sessions.expiresAt,new Date()),
      demoEnabled() ? undefined : eq(users.demo,false),
      or(isNull(identityAccounts.userId),eq(identityAccounts.status,"active")),
      emailRequired() ? or(isNull(identityAccounts.userId),sql`${identityAccounts.verifiedAt} IS NOT NULL`) : undefined));
  return user ?? null;
}
export async function requireUser(request:NextRequest, allowed?:readonly Role[]) {
  const user = await currentUser(request);
  if (!user) throw new HttpError(401,"Sign in to access your workspace.");
  if (allowed && !allowed.includes(user.role)) throw new HttpError(403,"Your role does not have access to this feature.");
  return user;
}

export async function identityQuota(email:string,scope="login") {
  const db = await database();
  const window = Math.floor(Date.now() / (15 * 60 * 1000));
  const bucket = digest(scope+":"+email);
  await db.delete(attempts).where(lt(attempts.window,window));
  const [row] = await db.insert(attempts).values({bucket,window,count:1}).onConflictDoUpdate({
    target:[attempts.bucket,attempts.window],set:{count:sql`${attempts.count}+1`},
  }).returning({count:attempts.count});
  if (row.count > 12) throw new HttpError(429,"Too many sign-in attempts. Try again after 15 minutes.");
  return {window,bucket};
}

function sessionResponse(user:User,token:string,status:number):NextResponse {
  const response = json({user},status);
  response.cookies.set(cookieName,token,{...cookieOptions,maxAge});
  return response;
}
function sessionRecord(userId:string,token:string) {
  return {digest:digest(token),userId,expiresAt:new Date(Date.now()+maxAge*1000)};
}
async function recordLogin(userId:string|null,outcome:LoginOutcome) {
  await (await database()).insert(loginHistory).values({id:randomUUID(),userId,outcome});
}

export async function login(request:NextRequest,body:Record<string,unknown>) {
  const email = emailField(body);
  const password = field(body,"password",128,1,false);
  const db = await database();
  let key;
  try {key=await identityQuota(email);}
  catch(error) {
    if (error instanceof HttpError && error.status===429) await recordLogin(null,"throttled");
    throw error;
  }
  const [record] = await db.select().from(users).where(eq(users.email,email));
  if (!await verifyPassword(password,record?.passwordHash) || !record || (record.demo && !demoEnabled())) {
    await recordLogin(record?.id ?? null,"invalid");
    throw new HttpError(401,"The email address or password is incorrect.");
  }
  const token=randomBytes(32).toString("hex");
  const previous=request.cookies.get(cookieName)?.value;
  const outcome=await db.transaction(async tx=>{
    const [locked]=await tx.select().from(users).where(eq(users.id,record.id)).for("update").limit(1);
    if (!locked || locked.passwordHash !== record.passwordHash) return "invalid";
    await establishIdentity(tx,record.id,locked.role,new Date());
    const [account]=await tx.select().from(identityAccounts).where(eq(identityAccounts.userId,record.id)).for("update").limit(1);
    if (account.status !== "active") return "suspended";
    if (emailRequired() && !account.verifiedAt) return "verification";
    if (account.mfaSecret) {
      const step=verifyAuthenticator(account.mfaSecret,body.totp,account.mfaLastStep);
      if (step===null) return body.totp ? "mfa" : "challenge";
      await mfaUsed(tx,record.id,step);
    }
    await tx.delete(sessions).where(or(lt(sessions.expiresAt,new Date()),previous ? eq(sessions.digest,digest(previous)) : undefined));
    await tx.insert(sessions).values(sessionRecord(record.id,token));
    await tx.delete(attempts).where(and(eq(attempts.bucket,key.bucket),eq(attempts.window,key.window)));
    await tx.insert(loginHistory).values({id:randomUUID(),userId:record.id,outcome:"success"});
    return "success";
  });
  if (outcome==="challenge") {
    await recordLogin(record.id,"mfa");
    return json({user:null,mfaRequired:true});
  }
  if (outcome!=="success") {
    await recordLogin(record.id,outcome);
    if (outcome==="verification") throw new HttpError(403,"Verify your email address before signing in.");
    if (outcome==="mfa") throw new HttpError(401,"Enter a valid unused authenticator code.");
    throw new HttpError(401,"The email address or password is incorrect.");
  }
  return sessionResponse(await accountView({id:record.id,email:record.email,name:record.name,role:record.role},record.demo),token,200);
}

export async function register(request:NextRequest,body:Record<string,unknown>) {
  const email = emailField(body);
  if (email.endsWith("@demo.example.test")) throw new HttpError(400,"Use a different email address. This domain is reserved for demonstration accounts.");
  const name = field(body,"name",100);
  const passwordHash = await hashPassword(field(body,"password",128,8,false));
  const token = randomBytes(32).toString("hex");
  const previous = request.cookies.get(cookieName)?.value;
  const db = await database();
  const user = await db.transaction(async tx => {
    const [created] = await tx.insert(users).values({id:randomUUID(),email,name,passwordHash,role:"applicant"}).returning(userFields);
    await establishIdentity(tx,created.id,"applicant",null);
    if (emailRequired()) return created;
    await tx.delete(sessions).where(or(lt(sessions.expiresAt,new Date()),previous ? eq(sessions.digest,digest(previous)) : undefined));
    await tx.insert(sessions).values(sessionRecord(created.id,token));
    await tx.insert(notifications).values({
      id:randomUUID(), userId:created.id, title:"Your applicant workspace is ready", body:"Select a program to start a draft application.",
    });
    return created;
  });
  if (emailRequired()) return json({user:null,verificationRequired:true},201);
  return sessionResponse(await accountView(user),token,201);
}
export async function logout(request:NextRequest) {
  const token = request.cookies.get(cookieName)?.value;
  if (token) await (await database()).delete(sessions).where(eq(sessions.digest,digest(token)));
  const response = json({ok:true});
  response.cookies.set(cookieName,"",{...cookieOptions,maxAge:0});
  return response;
}
export async function updateProfile(user:User,body:Record<string,unknown>) {
  const [updated] = await (await database()).update(users).set({name:field(body,"name",100)}).where(eq(users.id,user.id)).returning(userFields);
  return sessionAccountView(updated);
}

export async function sessionAccountView(user:User) {
  const [record]=await (await database()).select({demo:users.demo}).from(users).where(eq(users.id,user.id)).limit(1);
  return accountView(user,record?.demo);
}

