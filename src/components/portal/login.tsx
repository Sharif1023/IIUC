"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpen, Eye, EyeOff, KeyRound } from "lucide-react";
import { api, errorMessage, useResource } from "./api";
import { roleNames, type DemoAccount, type Role, type User } from "./model";
import { Brand, Button, Feedback } from "./ui";

export function Login({ preferred, onLogin }: { preferred: Role; onLogin: (user: User) => void }) {
  const [register, setRegister] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totp, setTotp] = useState("");
  const [mfa, setMfa] = useState(false);
  const [verification, setVerification] = useState<{demoLink?:string}|null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [selected, setSelected] = useState<Role>(preferred);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const accounts = useResource<{ accounts: DemoAccount[] }>("/api/auth/demo");
  const active = accounts.data?.accounts.find((account) => account.role === selected) ?? accounts.data?.accounts[0];
  async function authenticate(demo?: DemoAccount) {
    setBusy(true);
    setError("");
    try {
      const signup = register && !demo;
      const body = demo ? { email: demo.email, password: demo.password } : signup ? { name, email, password } : { email, password, totp };
      const result = await api<{ user:User|null; mfaRequired?:boolean; verificationRequired?:boolean; demoLink?:string }>(
        signup ? "/api/auth/register" : "/api/auth/login","POST",body);
      if (result.user) onLogin(result.user);
      else if (result.mfaRequired) setMfa(true);
      else if (result.verificationRequired) {
        setPassword("");
        setVerification({demoLink:result.demoLink});
      }
    } catch (issue) { setError(errorMessage(issue)); }
    finally { setBusy(false); }
  }
  function submit(event: FormEvent) { event.preventDefault(); void authenticate(); }
  function toggleMode() { setRegister(!register); setPassword(""); setTotp(""); setMfa(false); setVerification(null); setError(""); }
  return <div className="pw-login">
    <header className="pw-login-header"><Brand/><Link className="pw-back" href="/"><ArrowLeft size={15}/> University website</Link></header>
    <main className="pw-login-main">
      <section className="pw-login-art" aria-label="University portal">
        <span className="pw-art-tag"><span/> UNIVERSITY PORTAL</span>
        <div><BookOpen size={33} strokeWidth={1.4}/><h1>Your university<br/><em>workspace.</em></h1><p>Access your profile, campus updates, and services in one place.</p></div>
      </section>
      <section className="pw-login-box">
        <div className="pw-kicker">{register ? "ADMISSIONS" : "PORTAL ACCESS"}</div>
        <h2>{register ? "Create an applicant account" : "Welcome back."}</h2>
        <p>{register ? "Use demo details to start a sample application." : "Sign in with your university or applicant account."}</p>
        <form onSubmit={submit} className="pw-form">
          {register && <label>Full name<input name="name" autoComplete="name" required maxLength={100} value={name} onChange={(event) => setName(event.target.value)}/></label>}
          <label>Email address<input type="email" name="email" autoComplete="username" required maxLength={254} placeholder="you@example.edu" value={email} onChange={(event) => setEmail(event.target.value)}/></label>
          <label>Password<span className="pw-password"><input type={showPassword ? "text" : "password"} name="password" autoComplete={register ? "new-password" : "current-password"} required minLength={register ? 8 : 1} maxLength={128} placeholder={register ? "At least 8 characters" : "Enter your password"} value={password} onChange={(event) => setPassword(event.target.value)}/><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></span></label>
          {mfa && <label>Authenticator code<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" value={totp} onChange={event=>setTotp(event.target.value)} required/></label>}
          <Feedback error>{error}</Feedback>
          {verification ? <Feedback>
            Verify your email to continue. <Link href={verification.demoLink || "/account/verify"} className="pw-text-btn">{verification.demoLink ? "Open demonstration link" : "Request another link"}</Link>
          </Feedback> : <Button type="submit" busy={busy}>{register ? "Create account" : "Sign in"}<ArrowRight size={16}/></Button>}
        </form>
        <div className="pw-register-line">{register ? "Already have an account?" : "Applying to Alderwick?"} <button type="button" className="pw-text-btn" onClick={toggleMode} disabled={busy}>{register ? "Sign in" : "Create an account"}</button></div>
        {!register && <div className="pw-register-line"><Link className="pw-text-btn" href="/account/reset">Forgot password?</Link> · <Link className="pw-text-btn" href="/account/verify">Verify email</Link></div>}
        {!!active && <div className="pw-demo"><div><KeyRound size={17}/><strong>Explore a demo portal</strong></div><label className="pw-demo-select"><select value={active.role} aria-label="Demo account role" onChange={(event) => setSelected(event.target.value as Role)}>{accounts.data?.accounts.map((account) => <option key={account.role} value={account.role}>{roleNames[account.role]}</option>)}</select><Button type="button" busy={busy} className="pw-btn-out" onClick={() => void authenticate(active)}>Enter demo <ArrowRight size={14}/></Button></label></div>}
        {accounts.error && <button type="button" className="pw-text-btn" onClick={accounts.refresh}>Reload demo accounts</button>}
      </section>
    </main>
    <footer className="pw-login-footer">Alderwick University <span>Fictional university · Thesis demonstration</span></footer>
  </div>;
}
