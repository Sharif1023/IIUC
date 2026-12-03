"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, ArrowUpRight, BookOpen, FilePenLine, Send } from "lucide-react";
import { api, errorMessage, useResource } from "@/components/portal/api";
import { canOpen, type User } from "@/components/portal/model";
import { useLanguage } from "@/components/public/Language";
import { Crumbs } from "./Directory";

type Session = {user:User|null;mfaRequired?:boolean;verificationRequired?:boolean;demoLink?:string};
export function ApplicantEntry({destination}:{destination:string}) {
  const {t}=useLanguage();
  const router=useRouter();
  const session=useResource<Session>("/api/auth/me");
  const [mode,setMode]=useState<"register"|"login">("register");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [mfa,setMfa]=useState(false);
  const [verification,setVerification]=useState<{demoLink?:string}|null>(null);
  const signedIn=session.data?.user;
  const canApply=Boolean(signedIn && canOpen("applications",signedIn));
  useEffect(()=>{if(canApply) router.replace(destination);},[canApply,destination,router]);

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(busy) return;
    setError("");setBusy(true);
    try {
      const data=Object.fromEntries(new FormData(event.currentTarget));
      const result=await api<Session>("/api/auth/"+mode,"POST",data);
      if(result.user && canOpen("applications",result.user)) router.replace(destination);
      else if(result.mfaRequired) setMfa(true);
      else if(result.verificationRequired) setVerification({demoLink:result.demoLink});
      else session.refresh();
    } catch(e) {setError(errorMessage(e));} finally {setBusy(false);}
  }
  async function switchAccount() {
    setBusy(true);setError("");
    try {await api("/api/auth/logout","POST");session.refresh();}
    catch(e){setError(errorMessage(e));} finally {setBusy(false);}
  }
  const steps = [
    { icon: BookOpen, title: t("Choose a program", "একটি প্রোগ্রাম বেছে নিন") },
    { icon: FilePenLine, title: t("Save and return to your draft", "খসড়া সংরক্ষণ করে পরে সম্পূর্ণ করুন") },
    { icon: Send, title: t("Submit and track your application", "আবেদন জমা দিন ও অগ্রগতি দেখুন") },
  ];
  return <main id="main-content" className="ex-main ex-apply"><div className="ex-width"><Crumbs section="admissions" current={t("Apply online","অনলাইনে আবেদন")} />
    <div className="ex-apply-grid"><section className="ex-apply-intro"><div className="ex-eyebrow"><i/>{t("Online admissions","অনলাইন ভর্তি")}</div><h1>{t("Your application starts here.","আপনার আবেদনের শুরু এখানে।")}</h1>
      <p>{t("Choose your program, write a short statement and follow your application from one workspace.","প্রোগ্রাম বেছে নিন, একটি সংক্ষিপ্ত বিবৃতি লিখুন এবং পোর্টালে আবেদনের অগ্রগতি দেখুন।")}</p>
      <ul className="ex-steps">{steps.map(({icon:Icon,title})=><li key={title}><Icon size={20}/>{title}</li>)}</ul>
      <Link href="/explore/academics?kind=program" className="ex-text-link">{t("Explore programs","প্রোগ্রাম দেখুন")}<ArrowUpRight size={15}/></Link>
    </section><section className="ex-form-panel" aria-labelledby="ex-account-heading"><div className="ex-meta">{t("Applicant portal","আবেদনকারী পোর্টাল")}</div>
      {session.loading || canApply ? <div role="status"><h2 id="ex-account-heading">{t("Opening your workspace…","আপনার পোর্টাল খোলা হচ্ছে…")}</h2></div>
      : session.error ? <div role="alert"><h2 id="ex-account-heading">{t("Unable to check your session","আপনার সেশন যাচাই করা যায়নি")}</h2><p>{session.error}</p><button type="button" className="ex-btn" onClick={session.refresh}>{t("Try again","আবার চেষ্টা করুন")}</button></div>
      : signedIn ? <><h2 id="ex-account-heading">{t("Switch to an applicant account","আবেদনকারীর অ্যাকাউন্টে প্রবেশ করুন")}</h2><p>{t("You are signed in as","আপনি যে পরিচয়ে প্রবেশ করেছেন")} {signedIn.name}.</p><button disabled={busy} className="ex-btn" onClick={switchAccount}>{t("Sign out and continue","সাইন আউট করে এগিয়ে যান")}</button><Link href="/portal" className="ex-text-link">{t("My workspace","আমার পোর্টাল")}<ArrowRight size={15}/></Link></>
      : <><h2 id="ex-account-heading">{mode==="register" ? t("Create an account","অ্যাকাউন্ট তৈরি করুন") : t("Welcome back","আবার স্বাগতম")}</h2><p>{t("This thesis demonstration accepts sample applications. Use demo details.","এই থিসিস প্রকল্পে নমুনা আবেদন জমা দেওয়া যায়। নমুনা তথ্য ব্যবহার করুন।")}</p>
      <form onSubmit={submit} key={mode}>{mode==="register" && <label>{t("Full name","পূর্ণ নাম")}<input name="name" autoComplete="name" required maxLength={100}/></label>}
        <label>{t("Email address","ইমেইল ঠিকানা")}<input type="email" name="email" autoComplete="email" required maxLength={254}/></label>
        <label>{t("Password","পাসওয়ার্ড")}<input type="password" name="password" autoComplete={mode==="register" ? "new-password" : "current-password"} minLength={mode==="register" ? 8 : 1} maxLength={128} required/>{mode==="register" && <small>{t("Use at least 8 characters.","কমপক্ষে ৮টি অক্ষর ব্যবহার করুন।")}</small>}</label>
        {mfa && <label>{t("Authenticator code","অথেনটিকেটর কোড")}<input name="totp" inputMode="numeric" pattern="[0-9]{6}" autoComplete="one-time-code" required/></label>}
        {verification ? <p role="status">{t("Verify your email to continue.","চালিয়ে যেতে ইমেইল যাচাই করুন।")} <Link className="ex-text-link" href={verification.demoLink || "/account/verify"}>{t("Email verification","ইমেইল যাচাই")}</Link></p> :
          <button disabled={busy} className="ex-btn" type="submit">{busy ? t("Please wait…","অপেক্ষা করুন…") : mode==="register" ? t("Create account & continue","অ্যাকাউন্ট তৈরি করে এগিয়ে যান") : t("Sign in & continue","সাইন ইন করে এগিয়ে যান")}<ArrowRight size={16}/></button>}
      </form><div className="ex-account-switch">{mode==="register" ? t("Already have an account?","ইতিমধ্যে অ্যাকাউন্ট আছে?") : t("New applicant?","নতুন আবেদনকারী?")} <button disabled={busy} className="ex-text-btn" onClick={()=>{setMode(mode==="register"?"login":"register");setError("");setMfa(false);setVerification(null);}}>{mode==="register" ? t("Sign in","সাইন ইন") : t("Create an account","অ্যাকাউন্ট তৈরি করুন")}</button>
      {mode==="login" && <div><Link className="ex-text-link" href="/account/reset">{t("Forgot password?","পাসওয়ার্ড ভুলে গেছেন?")}</Link></div>}</div></>}
      {error && <p role="alert" className="ex-error">{error}</p>}
    </section></div></div></main>;
}
