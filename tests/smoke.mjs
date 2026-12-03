import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

const base = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";
const enabled = process.env.ALLOW_DEMO_SMOKE === "1";
const runId = randomUUID();
const password = "Smoke-test-applicant-01";

async function call(path, method = "GET", body, cookie, extraHeaders = {}) {
  const response = await fetch(new URL("/api/" + path,base), {
    method,
    headers:{...(body ? {"Content-Type":"application/json"} : {}), ...(cookie ? {cookie} : {}), ...extraHeaders},
    body:body ? JSON.stringify(body) : undefined,
  });
  const result = await response.json();
  return {status:response.status,result,cookie:response.headers.get("set-cookie")?.split(";")[0]};
}
async function expect(status, promise) {
  const reply = await promise;
  assert.equal(reply.status,status,`Expected ${status}, got ${reply.status}: ${JSON.stringify(reply.result)}`);
  return reply;
}

test("University API, admissions workflow and role boundaries",{
  skip:enabled ? false : "Set ALLOW_DEMO_SMOKE=1 and TEST_BASE_URL for an isolated demonstration database.",
  timeout:240000,
},async t => {
  const {result:{accounts}} = await expect(200,call("auth/demo"));
  assert.equal(accounts.length,10,"Enable DEMO_ACCOUNTS only on the isolated test installation.");
  async function signIn(role) {
    const {email,password} = accounts.find(account => account.role === role);
    const reply = await expect(200,call("auth/login","POST",{email,password}));
    assert.equal(reply.result.user.role,role);
    assert.ok(reply.cookie);
    return reply.cookie;
  }
  const {result:{items:programs}} = await expect(200,call("content?kind=program"));
  assert.ok(programs.length >= 1);
  const program = programs[0];
  await t.test("published catalog, search and repeat subscriptions",async () => {
    assert.equal((await expect(200,call(`content/${program.slug}`))).result.item.title,program.title);
    const found = await expect(200,call("search?q="+encodeURIComponent(program.title)));
    assert.ok(found.result.results.some(item => item.href === `/explore/${program.meta.section}/${program.slug}`));
    const subscriber = {email:`newsletter-${runId}@example.test`};
    await expect(200,call("newsletter","POST",subscriber));
    await expect(200,call("newsletter","POST",subscriber));
    await expect(400,call("newsletter","POST",{email:"invalid"}));
    await expect(403,call("newsletter","POST",subscriber,undefined,{Origin:"https://unrelated.example.test"}));
  });
  await expect(401,call("cms"));
  await expect(401,call("notifications"));
  const student = await signIn("student");
  await expect(403,call("cms","GET",undefined,student));
  await expect(403,call("applications","GET",undefined,student));
  const admin = await signIn("admin");
  await expect(403,call("cms","GET",undefined,admin));
  const applicantCredentials = {name:"Smoke test applicant",email:`applicant-${runId}@example.test`,password};
  const applicant = (await expect(201,call("auth/register","POST",{...applicantCredentials,role:"superadmin"}))).cookie;
  assert.equal((await expect(200,call("auth/me","GET",undefined,applicant))).result.user.role,"applicant");
  const peer = await signIn("applicant");
  await t.test("private drafts, submission and a single final decision",async () => {
    const {result:{item}} = await expect(201,call("applications","POST",{
      programSlug:program.slug,status:"draft",statement:"",applicantId:"00000000-0000-0000-0000-000000000000",
    },applicant));
    assert.equal(item.status,"draft");
    const mine = await expect(200,call("applications","GET",undefined,applicant));
    assert.equal(mine.result.items.length,1);
    const others = await expect(200,call("applications","GET",undefined,peer));
    assert.ok(!others.result.items.some(row => row.id===item.id));
    const queue = await expect(200,call("applications","GET",undefined,admin));
    assert.ok(!queue.result.items.some(row => row.id===item.id));
    await expect(404,call(`applications/${item.id}`,"PATCH",{statement:"Another applicant's edit."},peer));
    await expect(400,call(`applications/${item.id}`,"PATCH",{status:"submitted"},applicant));
    const saved = await expect(200,call(`applications/${item.id}`,"PATCH",{status:"submitted",statement:"This is a complete demonstration statement."},applicant));
    assert.equal(saved.result.item.status,"submitted");
    await expect(409,call(`applications/${item.id}`,"PATCH",{statement:"Late edit."},applicant));
    const decisions = await Promise.all(["approved","declined"].map(status =>
      call(`applications/${item.id}`,"PATCH",{status},admin)));
    assert.deepEqual(decisions.map(reply => reply.status).sort(),[200,409]);
    assert.ok(["approved","declined"].includes((await expect(200,call("applications","GET",undefined,applicant))).result.items[0].status));
  });
  await t.test("notification ownership, profile persistence and revocable sessions",async () => {
    const items = (await expect(200,call("notifications","GET",undefined,applicant))).result.items;
    assert.ok(items.length >= 3);
    await expect(404,call("notifications","PATCH",{id:items[0].id},peer));
    await expect(200,call("notifications","PATCH",{id:items[0].id},applicant));
    assert.equal((await expect(200,call("notifications","GET",undefined,applicant))).result.items.find(row=>row.id===items[0].id).read,true);
    await expect(200,call("profile","PATCH",{name:"Updated sample profile",role:"superadmin"},applicant));
    const profile = (await expect(200,call("auth/me","GET",undefined,applicant))).result.user;
    assert.equal(profile.name,"Updated sample profile");
    assert.equal(profile.role,"applicant");
    await expect(200,call("auth/logout","POST",undefined,applicant));
    assert.equal((await expect(200,call("auth/me","GET",undefined,applicant))).result.user,null);
    await expect(401,call("auth/login","POST",{...applicantCredentials,password:"incorrect"}));
    await expect(200,call("auth/login","POST",applicantCredentials));
  });
  await t.test("CMS drafts, publication and withdrawal",async () => {
    const editor = await signIn("superadmin");
    const publication = {
      slug:"smoke-"+runId,kind:"article",title:"Smoke test article",description:"A temporary sample publication.",
      body:"A demonstration of the live editorial workflow.",meta:{section:"about"},published:false,
    };
    const {result:{item}} = await expect(201,call("cms","POST",publication,editor));
    await expect(404,call("content/"+item.slug));
    await expect(200,call("cms/"+item.id,"PATCH",{published:true},editor));
    assert.equal((await expect(200,call("content/"+item.slug))).result.item.published,true);
    await expect(200,call("cms/"+item.id,"PATCH",{published:false},editor));
    await expect(404,call("content/"+item.slug));
  });
});
