import test from "node:test";
import assert from "node:assert/strict";
import { createHmac,randomUUID } from "node:crypto";

const base=process.env.TEST_BASE_URL || "http://127.0.0.1:3000";
const enabled=process.env.ALLOW_PHASE3_IDENTITY_TESTS==="1";
const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

async function request(path,{method="GET",body,cookie}={}) {
  const response=await fetch(new URL("/api/"+path,base),{
    method,headers:{...(body ? {"Content-Type":"application/json"} : {}),...(cookie ? {cookie} : {})},
    ...(body ? {body:JSON.stringify(body)} : {}),
  });
  const result=await response.json();
  const session=response.headers.get("set-cookie")?.split(";")[0];
  return {status:response.status,session,result};
}
const post=(path,body,cookie)=>request(path,{method:"POST",body,cookie});
const patch=(path,body,cookie)=>request(path,{method:"PATCH",body,cookie});

function demoToken(link) {
  assert.ok(link,"Set AUTH_DEMO_DELIVERY=true on a dedicated embedded QA database.");
  return new URLSearchParams(new URL(link,base).hash.slice(1)).get("token");
}
function totp(secret,offset=0) {
  let bits=0,value=0;
  const bytes=[];
  for (const char of secret) {
    value=(value<<5)|alphabet.indexOf(char);
    bits+=5;
    if (bits>=8) {
      bits-=8;
      bytes.push((value>>>bits)&255);
    }
  }
  const counter=Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)+offset));
  const mac=createHmac("sha1",Buffer.from(bytes)).update(counter).digest();
  return String((mac.readUInt32BE(mac[19]&15)&0x7fffffff)%1000000).padStart(6,"0");
}

test("Phase 3 identity, email verification, password recovery, roles, suspension and MFA",{
  skip:!enabled,timeout:180000,
},async t=>{
  const demo=await request("auth/demo");
  const superAccount=demo.result.accounts.find(item=>item.role==="superadmin");
  assert.ok(superAccount);
  const administrator=await post("auth/login",{email:superAccount.email,password:superAccount.password});
  assert.equal(administrator.status,200);
  const root=administrator.session;
  assert.ok(administrator.result.user.permissions.includes("identity.manage"));
  const roles=await request("administration/roles",{cookie:root});
  assert.equal(roles.status,200);
  assert.equal(roles.result.roles.length>=24,true);
  assert.equal((await request("administration/users")).status,401);

  const email="identity-"+randomUUID()+"@example.test";
  const password="Alderwick-example-"+randomUUID();
  const nextPassword="Alderwick-new-"+randomUUID();
  let id;
  await t.test("signup verification and single-use password reset",async()=>{
    const registration=await post("auth/register",{name:"Identity QA",email,password,role:"superadmin"});
    assert.equal(registration.status,201);
    assert.equal(registration.result.verificationRequired,true);
    assert.equal(registration.session,undefined);
    assert.equal((await post("auth/login",{email,password})).status,403);
    const token=demoToken(registration.result.demoLink);
    assert.equal((await post("auth/verify-email/confirm",{token})).status,200);
    assert.equal((await post("auth/verify-email/confirm",{token})).status,400);
    const initial=await post("auth/login",{email,password});
    assert.equal(initial.status,200);
    id=initial.result.user.id;
    assert.deepEqual(initial.result.user.roles,["applicant"]);
    assert.equal(initial.result.user.emailVerified,true);
    assert.equal((await request("administration/users",{cookie:initial.session})).status,403);
    const recovery=await post("auth/password-reset",{email});
    assert.equal(recovery.status,202);
    const reset=demoToken(recovery.result.demoLink);
    const results=await Promise.all([1,2].map(()=>post("auth/password-reset/confirm",{token:reset,password:nextPassword})));
    assert.deepEqual(results.map(item=>item.status).sort(),[200,400]);
    assert.equal((await request("auth/me",{cookie:initial.session})).result.user,null);
    assert.equal((await post("auth/login",{email,password})).status,401);
    assert.equal((await post("auth/login",{email,password:nextPassword})).status,200);
  });

  await t.test("assigned applicant access follows grants and preserves ownership",async()=>{
    const {result:catalog}=await request("content?kind=program");
    assert.ok(catalog.items.length);
    const body={programSlug:catalog.items[0].slug,statement:"Applicant ownership test draft."};
    const owner=await post("auth/login",{email,password:nextPassword});
    const existing=await post("applications",body,owner.session);
    assert.equal(existing.status,201);
    const draftId=existing.result.item.id;
    const result=await patch("administration/users/"+id,{roles:["content-editor"]},root);
    assert.equal(result.status,200);
    assert.deepEqual(result.result.item.roles,["content-editor"]);
    assert.equal((await request("applications?scope=own",{cookie:owner.session})).status,401);
    const former=await post("auth/login",{email,password:nextPassword});
    assert.equal(former.result.user.role,"applicant");
    assert.equal((await request("applications?scope=own",{cookie:former.session})).status,403);
    assert.equal((await post("applications",body,former.session)).status,403);
    assert.equal((await patch("applications/"+draftId+"?scope=own",body,former.session)).status,403);
    const hidden=await request("search?q=My%20applications",{cookie:former.session});
    assert.ok(hidden.result.results.every(item=>item.href!=="/portal/applications"));

    const teacherCredentials={email:"identity-teacher-"+randomUUID()+"@example.test",password:"Alderwick-teacher-"+randomUUID()};
    const teacher=await post("administration/users",{...teacherCredentials,name:"Applicant Role QA",roles:["teacher"]},root);
    assert.equal(teacher.status,201);
    const verify=await post("auth/verify-email",{email:teacherCredentials.email});
    assert.equal((await post("auth/verify-email/confirm",{token:demoToken(verify.result.demoLink)})).status,200);
    const before=await post("auth/login",teacherCredentials);
    assert.equal((await request("applications?scope=own",{cookie:before.session})).status,403);
    assert.equal((await patch("administration/users/"+teacher.result.item.id,{roles:["teacher","applicant"]},root)).status,200);
    assert.equal((await request("applications?scope=own",{cookie:before.session})).status,401);
    const after=await post("auth/login",teacherCredentials);
    assert.equal(after.result.user.role,"teacher");
    assert.equal((await patch("applications/"+draftId+"?scope=own",body,after.session)).status,404);
    const created=await post("applications",body,after.session);
    assert.equal(created.status,201);
    const own=await request("applications",{cookie:after.session});
    assert.equal(own.status,200);
    assert.deepEqual(own.result.items.map(item=>item.id),[created.result.item.id]);
    assert.equal((await patch("applications/"+created.result.item.id+"?scope=own",{statement:"Updated own draft."},after.session)).status,200);
    assert.equal((await request("applications?scope=review",{cookie:after.session})).status,403);
    const visible=await request("search?q=My%20applications",{cookie:after.session});
    assert.ok(visible.result.results.some(item=>item.href==="/portal/applications"));
  });

  await t.test("audited user provisioning, role grants and immediate suspension",async()=>{
    assert.equal((await patch("administration/users/"+id,{roles:["superadmin"]},root)).status,403);
    assert.equal((await patch("administration/users/"+id,{status:"suspended"},root)).status,200);
    const status=await request("administration/users?q="+encodeURIComponent(email),{cookie:root});
    assert.equal(status.result.items[0].status,"suspended");
    const history=await request("administration/identity/history",{cookie:root});
    assert.equal(history.status,200);
    assert.ok(history.result.items.some(item=>item.userId===id && item.outcome==="success"));
    assert.ok(history.result.items.every(item=>!Object.hasOwn(item,"email")&&!Object.hasOwn(item,"passwordHash")));
    const editor=roles.result.roles.find(item=>item.code==="content-editor");
    assert.equal((await patch("administration/roles/content-editor",{permissions:editor.permissions},root)).status,200);
    assert.equal((await patch("administration/roles/superadmin",{permissions:[]},root)).status,403);
  });

  await t.test("privileged MFA enrollment, challenge and replay protection",async()=>{
    const email="identity-mfa-"+randomUUID()+"@example.test";
    const password="Alderwick-exhibition-"+randomUUID();
    const created=await post("administration/users",{name:"MFA QA",email,password,roles:["content-manager"]},root);
    assert.equal(created.status,201);
    assert.ok(!Object.hasOwn(created.result.item,"passwordHash"));
    const verification=await post("auth/verify-email",{email});
    assert.equal((await post("auth/verify-email/confirm",{token:demoToken(verification.result.demoLink)})).status,200);
    const login=await post("auth/login",{email,password});
    assert.equal(login.status,200);
    assert.equal(login.result.user.mfaAvailable,true);
    const setup=await post("auth/mfa",{action:"start",password},login.session);
    assert.equal(setup.status,200);
    assert.ok(setup.result.uri.startsWith("otpauth://totp/"));
    const secret=setup.result.secret;
    const enable=await post("auth/mfa",{action:"enable",password,totp:totp(secret,-1)},login.session);
    assert.equal(enable.status,200);
    const challenge=await post("auth/login",{email,password});
    assert.equal(challenge.status,200);
    assert.equal(challenge.result.mfaRequired,true);
    assert.equal(challenge.session,undefined);
    const code=totp(secret);
    const authenticated=await post("auth/login",{email,password,totp:code});
    assert.equal(authenticated.status,200);
    assert.ok(authenticated.session);
    assert.equal((await post("auth/login",{email,password,totp:code})).status,401);
    await patch("administration/users/"+created.result.item.id,{status:"suspended"},root);
    assert.equal((await request("auth/me",{cookie:authenticated.session})).result.user,null);
    assert.equal((await post("auth/login",{email,password,totp:totp(secret,1)})).status,401);
  });
});
