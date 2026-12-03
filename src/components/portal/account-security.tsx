"use client";
import { useState,useSyncExternalStore,type FormEvent } from "react";
import Link from "next/link";
import { api,errorMessage } from "./api";
import { Brand,Button,Feedback,Panel } from "./ui";
import type { User } from "./model";

function subscribe(change:()=>void) {
  window.addEventListener("hashchange",change);
  return ()=>window.removeEventListener("hashchange",change);
}
function tokenFromUrl() {
  const token=new URLSearchParams(window.location.hash.slice(1)).get("token");
  return token && /^[a-f0-9]{64}$/.test(token) ? token : "";
}
const noToken=()=>"";

export function AccountRecovery({purpose}:{purpose:"reset"|"verify"}) {
  const token=useSyncExternalStore(subscribe,tokenFromUrl,noToken);
  const reset=purpose==="reset";
  const endpoint=reset ? "password-reset" : "verify-email";
  const heading=reset ? "Reset your password" : "Verify your email address";
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [result,setResult]=useState<{done:boolean;demoLink?:string} | null>(null);
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data=Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      const response=await api<{ok:boolean;demoLink?:string}>("/api/auth/"+endpoint+(token ? "/confirm" : ""),"POST",token ? {...data,token} : data);
      setResult({done:Boolean(token),demoLink:response.demoLink});
      if (token) window.history.replaceState(window.history.state,"",window.location.pathname);
    } catch (issue) {setError(errorMessage(issue));}
    finally {setBusy(false);}
  }
  return <div className="pw-root pw-login">
    <header className="pw-login-header"><Brand/><Link className="pw-back" href="/portal/login">Back to sign in</Link></header>
    <main className="pw-login-main">
      <section className="pw-login-box">
        <h1>{heading}</h1>
        {result ? <div role="status">
          <p>{result.done ? reset ? "Your password has been updated." : "Your email address has been verified."
            : "If an eligible account exists, a link will be sent to the address you entered."}</p>
          {result.demoLink && <a className="pw-text-btn" href={result.demoLink} onClick={()=>setResult(null)}>Open the demonstration link</a>}
          {!result.done && <div><button className="pw-text-btn" type="button" onClick={()=>setResult(null)}>Use another email address</button></div>}
          <div><Link className="pw-text-btn" href="/portal/login">Continue to sign in</Link></div>
        </div> : <>
          <p>{token ? reset ? "Enter a new password for your account." : "Confirm this verification request." : "Enter the email address associated with your account."}</p>
          <form className="pw-form" onSubmit={submit}>
            {token ? reset && <label>New password<input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required/></label> :
              <label>Email address<input type="email" name="email" autoComplete="email" maxLength={254} required/></label>}
            <Feedback error>{error}</Feedback>
            <Button busy={busy} type="submit">{token ? reset ? "Change password" : "Verify email" : "Request link"}</Button>
          </form>
        </>}
      </section>
    </main>
  </div>;
}

type Setup={secret:string;uri:string};
export function AuthenticatorSettings({user,onUpdated}:{user:User;onUpdated:(next:User)=>void}) {
  const [setup,setSetup]=useState<Setup|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");
  if (!user.mfaAvailable && !user.mfaEnabled) return null;
  const action=user.mfaEnabled ? "disable" : setup ? "enable" : "start";
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form=event.currentTarget;
    const fields=Object.fromEntries(new FormData(form));
    setError("");setMessage("");setBusy(true);
    try {
      const result=await api<{secret?:string;uri?:string;effective:boolean}>("/api/auth/mfa","POST",{...fields,action});
      form.reset();
      if (result.secret && result.uri) setSetup({secret:result.secret,uri:result.uri});
      else {
        setSetup(null);
        onUpdated({...user,mfaEnabled:result.effective});
        setMessage(result.effective ? "Two-step verification enabled." : "Two-step verification disabled.");
      }
    } catch (issue) {setError(errorMessage(issue));}
    finally {setBusy(false);}
  }
  return <Panel title="Two-step verification"><div className="pw-profile">
    <p>{user.mfaEnabled ? "An authenticator is required when you sign in." : "Add an authenticator app to protect this account."}</p>
    {setup && <p>In your authenticator app, add a time-based account with this key. <code>{setup.secret}</code></p>}
    <form className="pw-form" onSubmit={submit}>
      <label>Current password<input name="password" autoComplete="current-password" type="password" maxLength={128} required/></label>
      {action!=="start" && <label>Authenticator code<input name="totp" inputMode="numeric" pattern="[0-9]{6}" autoComplete="one-time-code" required/></label>}
      <Feedback error>{error}</Feedback><Feedback>{message}</Feedback>
      <Button busy={busy} type="submit">{action==="start" ? "Set up authenticator" : action==="enable" ? "Enable authenticator" : "Disable authenticator"}</Button>
      {setup && <button className="pw-text-btn" type="button" onClick={()=>setSetup(null)}>Cancel setup</button>}
    </form>
  </div></Panel>;
}
