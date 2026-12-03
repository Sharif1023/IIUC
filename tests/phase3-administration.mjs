import assert from "node:assert/strict";
import test from "node:test";

const base=process.env.TEST_BASE_URL || "http://127.0.0.1:3000";
const enabled=process.env.ALLOW_DEMO_SMOKE==="1";
async function api(path,method="GET",body,cookie) {
  const response=await fetch(new URL("/api/"+path,base),{
    method,headers:{...(body?{"Content-Type":"application/json"}:{}),...(cookie?{cookie}:{})},
    body:body?JSON.stringify(body):undefined,
  });
  return {status:response.status,body:await response.json(),cookie:response.headers.get("set-cookie")?.split(";")[0]};
}
function expected(response,status) {
  assert.equal(response.status,status,response.body.error||"Unexpected response status");
  return response.body;
}

test("Administration database, public settings and route protection",{
  skip:enabled?false:"Enable ALLOW_DEMO_SMOKE=1 on a disposable database.",
},async t=>{
  const accounts=expected(await api("auth/demo"),200).accounts;
  async function signIn(role) {
    const credentials=accounts.find(account=>account.role===role);
    assert.ok(credentials);
    const reply=await api("auth/login","POST",{email:credentials.email,password:credentials.password});
    expected(reply,200);
    assert.ok(reply.cookie);
    return reply.cookie;
  }
  const editor=await signIn("superadmin");
  const student=await signIn("student");
  const institutions=expected(await api("university"),200);
  await t.test("live metrics and scoped access",async()=>{
    expected(await api("administration/dashboard"),401);
    expected(await api("administration/settings","GET",undefined,student),403);
    expected(await api("administration/audit","GET",undefined,student),403);
    const summary=expected(await api("administration/dashboard","GET",undefined,editor),200);
    const programs=expected(await api("content?section=academics&kind=program"),200).items;
    assert.equal(summary.metrics.programs,programs.length);
    for (const value of Object.values(summary.metrics)) assert.ok(Number.isInteger(value)&&value>=0);
    assert.ok(summary.metrics.students>=1 && summary.metrics.employees>=1);
    assert.ok(summary.academic.courses>0);
    assert.equal(summary.finance.currency,"BDT");
  });
  await t.test("validated changes appear on public requests and exclude private configuration",async()=>{
    const current=expected(await api("administration/settings","GET",undefined,editor),200).settings;
    const visible=institutions.settings;
    assert.equal(Object.hasOwn(visible,"emailFrom"),false);
    assert.equal(Object.hasOwn(visible,"notificationsEnabled"),false);
    expected(await api("administration/settings","PATCH",{primaryColor:"invalid"},editor),400);
    expected(await api("administration/settings","PATCH",{defaultLanguage:"bn",enabledLanguages:["en"]},editor),400);
    try {
      expected(await api("administration/settings","PATCH",{footerText:"Phase 3 preview publication",emailFrom:"sample@example.test"},editor),200);
      const publicConfig=expected(await api("university"),200);
      assert.equal(publicConfig.settings.footerText,"Phase 3 preview publication");
      assert.equal(publicConfig.settings.emailFrom,undefined);
      const html=await (await fetch(new URL("/",base))).text();
      assert.match(html,/Phase 3 preview publication/);
      assert.doesNotMatch(html,/sample@example\.test/);
    } finally {
      expected(await api("administration/settings","PATCH",{footerText:current.footerText,emailFrom:current.emailFrom},editor),200);
    }
  });
  await t.test("menu and homepage updates persist and are audited",async()=>{
    const initial=institutions;
    const url="/explore/about";
    const addition={id:"phase3-review-link",label:"Academic review link",labelBn:"শিক্ষা পর্যালোচনা",href:url,location:"footer",children:[]};
    const target=initial.homepage.find(section=>section.key==="finder");
    assert.ok(target);
    expected(await api("administration/navigation","PATCH",{menus:[{...addition,href:"javascript:example"}]},editor),400);
    try {
      expected(await api("administration/navigation","PATCH",{menus:[...initial.menus,addition]},editor),200);
      expected(await api("administration/homepage","PATCH",{sections:[{...target,visible:false}]},editor),200);
      const publicConfig=expected(await api("university"),200);
      assert.ok(publicConfig.menus.some(menu=>menu.id===addition.id));
      assert.equal(publicConfig.homepage.find(section=>section.key==="finder")?.visible,false);
      const html=await (await fetch(new URL("/",base))).text();
      assert.match(html,/Academic review link/);
      assert.doesNotMatch(html,/id="program-finder"/);
      const audit=expected(await api("administration/audit?action=homepage.update","GET",undefined,editor),200);
      assert.ok(audit.items.some(item=>item.action==="homepage.update"));
    } finally {
      expected(await api("administration/navigation","PATCH",{menus:initial.menus},editor),200);
      expected(await api("administration/homepage","PATCH",{sections:[target]},editor),200);
    }
  });
});

