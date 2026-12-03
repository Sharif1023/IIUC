import { randomUUID } from "node:crypto";
import { and,eq,ne } from "drizzle-orm";
import type { NextRequest } from "next/server";
import type { User } from "./auth";
import { database } from "./db";
import { field,HttpError } from "./http";
import { base32,encryptAuthenticatorSecret,newAuthenticatorSecret,verifyAuthenticator } from "./identity-otp";
import { isPrivileged } from "./identity-policy";
import { authenticatorKey,capabilities,establishIdentity,identityQuota,tokenDigest } from "./identity-store";
import { verifyPassword } from "./password";
import { audit,sessions,users } from "./schema";
import { identityAccounts } from "./schema-identity";

export async function changeAuthenticator(request:NextRequest,actor:User,body:Record<string,unknown>) {
  const action=body.action;
  if (action!=="start" && action!=="enable" && action!=="disable") throw new HttpError(400,"Choose an authenticator action.");
  if (!authenticatorKey()) throw new HttpError(503,"Authenticator setup is unavailable.");
  if (action!=="disable" && !isPrivileged((await capabilities(actor)).permissions)) {
    throw new HttpError(403,"Your account does not have authenticator enrollment access.");
  }
  await identityQuota(actor.email,"mfa-settings");
  const password=field(body,"password",128,1,false);
  const db=await database();
  const [record]=await db.select().from(users).where(eq(users.id,actor.id)).limit(1);
  if (!record || record.demo) throw new HttpError(403,"This account cannot enroll an authenticator.");
  if (!await verifyPassword(password,record.passwordHash)) throw new HttpError(401,"Enter your current password.");
  return db.transaction(async tx=>{
    const [locked]=await tx.select().from(users).where(eq(users.id,actor.id)).for("update");
    if (!locked || locked.passwordHash!==record.passwordHash) throw new HttpError(409,"Sign in again and retry.");
    await establishIdentity(tx,actor.id,actor.role,new Date());
    const [account]=await tx.select().from(identityAccounts).where(eq(identityAccounts.userId,actor.id)).for("update");
    if (account.status!=="active") throw new HttpError(403,"The account is unavailable.");
    const owner=eq(identityAccounts.userId,actor.id);
    if (action==="start") {
      if (account.mfaSecret) throw new HttpError(409,"An authenticator is already enabled.");
      const secret=newAuthenticatorSecret();
      await tx.update(identityAccounts).set({mfaCandidate:encryptAuthenticatorSecret(secret),
        mfaCandidateUntil:new Date(Date.now()+10*60_000)}).where(owner);
      const key=base32(secret);
      const parameters=new URLSearchParams({secret:key,issuer:"Alderwick University",digits:"6",period:"30"});
      return {secret:key,uri:"otpauth://totp/"+encodeURIComponent("Alderwick University:"+actor.email)+"?"+parameters,effective:false};
    }
    const candidateExpired=!account.mfaCandidateUntil || account.mfaCandidateUntil<=new Date();
    if (action==="enable" && (account.mfaSecret || candidateExpired)) throw new HttpError(409,"Start a fresh authenticator setup.");
    const selected=action==="enable" ? account.mfaCandidate : account.mfaSecret;
    if (!selected) throw new HttpError(409,"No authenticator is available.");
    const step=verifyAuthenticator(selected,body.totp,account.mfaLastStep);
    if (step===null) throw new HttpError(400,"Enter a valid unused authenticator code.");
    const effective=action==="enable";
    await tx.update(identityAccounts).set({mfaSecret:effective ? selected : null,mfaLastStep:effective ? step : null,
      mfaCandidate:null,mfaCandidateUntil:null}).where(owner);
    const token=request.cookies.get("university_session")?.value;
    await tx.delete(sessions).where(and(eq(sessions.userId,actor.id),token ? ne(sessions.digest,tokenDigest(token)) : undefined));
    await tx.insert(audit).values({id:randomUUID(),actorId:actor.id,resourceId:actor.id,action:"identity.mfa-"+action});
    return {effective};
  });
}
