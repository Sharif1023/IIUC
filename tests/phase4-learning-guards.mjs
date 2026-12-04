import assert from "node:assert/strict";
import test from "node:test";

test("Staged ERP routes enforce access and report pending migrations",{
  skip:process.env.ALLOW_PHASE4_LEARNING_GUARDS!=="1",
},async()=>{
  const base=new URL(process.env.TEST_BASE_URL||"http://127.0.0.1:3000");
  assert.ok(["127.0.0.1","localhost","[::1]"].includes(base.hostname),"Use an isolated loopback demo instance.");
  const endpoint=path=>new URL(`/api/${path}`,base);
  const demo=await fetch(endpoint("auth/demo"));
  assert.equal(demo.status,200);
  const {accounts}=await demo.json();
  async function signIn(role) {
    const account=accounts.find(item=>item.role===role);
    assert.ok(account,`Missing demo role ${role}`);
    const login=await fetch(endpoint("auth/login"),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(account)});
    assert.equal(login.status,200);
    return login.headers.get("set-cookie")?.split(";")[0];
  }
  const student=await signIn("student"),teacher=await signIn("teacher"),humanResources=await signIn("hr");
  const availability=await fetch(endpoint("erp/availability"),{headers:{cookie:student}});
  assert.equal(availability.status,200);
  assert.deepEqual(await availability.json(),{academics:false,admissions:false,attendance:false,registration:false,records:false});
  for (const [path,user] of [["academic-registration/workspace",student],["academic-attendance/workspace",teacher]]) {
    assert.equal((await fetch(endpoint(path))).status,401);
    assert.equal((await fetch(endpoint(path),{headers:{cookie:humanResources}})).status,403);
    const pending=await fetch(endpoint(path),{headers:{cookie:user}});
    assert.equal(pending.status,503,`Run against a disposable database where migration 11 is staged.`);
    assert.match((await pending.json()).error,/awaiting its database migration/i);
  }
  for (const path of ["academic/overview","admissions/workspace","student-records/self","student-records/learning"]) {
    assert.equal((await fetch(endpoint(path))).status,401);
    const pending=await fetch(endpoint(path),{headers:{cookie:student}});
    assert.equal(pending.status,503,path);
    assert.match((await pending.json()).error,/awaiting its database migration/i);
  }
});
