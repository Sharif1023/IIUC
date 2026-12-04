import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";

const base = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";
const knownSections = [
  "about", "administration", "admissions", "academics", "research", "iqac", "library",
  "campus-life", "news", "notices", "events", "careers", "transport", "services",
  "contact", "leadership", "international", "alumni", "galleries",
];
const categories = {
  news: ["university","faculty","department","research","student-achievements","press-releases","archive"],
  notices: ["general","academic","admission","examination","results","administrative","iqac","library","jobs","holiday","archive"],
  events: ["upcoming","past","conferences","seminars","workshops","cultural","archive"],
};
const tracks = ["undergraduate","postgraduate","masters","mba","diploma","certificate","language","international"];
const academicRoutes = { faculty:"faculties", department:"departments", person:"people", program:"programs" };
const directoryRoutes = ["/", "/apply", "/explore", "/faculties", "/departments", "/people", "/programs"];
const absolute = route => new URL(route, base);
const knownArchiveRoutes = Object.entries(categories).flatMap(([section,values]) =>
  values.map(category=>"/explore/"+section+"/category/"+category));

async function html(route) {
  const response = await fetch(absolute(route));
  const body = await response.text();
  assert.equal(response.status,200,route);
  if (!route.startsWith("/portal")) assert.match(body,/<h1(?:\s|>)/,route + " renders a page heading");
  return body;
}

test("Every published route, archive category and linked internal page responds", {timeout:240000}, async () => {
  const catalogResponse = await fetch(absolute("/api/content"));
  assert.equal(catalogResponse.status,200);
  const {items} = await catalogResponse.json();
  assert.ok(items.length >= 180,"The complete demonstration catalog is seeded.");
  const publicationRoutes = items.map(item=>"/explore/"+item.meta.section+"/"+item.slug);
  const mirrors = items.filter(item => item.meta.section === "academics" && academicRoutes[item.kind])
    .map(item=>"/"+academicRoutes[item.kind]+"/"+item.slug);
  const expected = [
    ...directoryRoutes, ...knownSections.map(section=>"/explore/"+section), ...knownArchiveRoutes,
    ...tracks.flatMap(track=>["/programs/level/"+track,"/programs/"+track]), ...publicationRoutes, ...mirrors,
  ];
  const queue = [...new Set(expected)];
  const seen = new Set(queue);
  const related = new Set();
  const assets = new Set();
  const failures = [];
  for (let index=0;index<queue.length;index+=8) {
    const batch=queue.slice(index,index+8);
    const results=await Promise.allSettled(batch.map(async route => {
      const body=await html(route);
      for (const match of body.matchAll(/href="(\/(?!\/)[^"#?]+)(?:[^"#]*)"/g)) {
        const href=match[1];
        if (href.startsWith("/documents/")) assets.add(href);
        if (!/^\/(?:explore|programs|faculties|departments|people|apply|portal)(?:\/|$)/.test(href)) continue;
        if (!seen.has(href)) { seen.add(href); queue.push(href); related.add(href); }
      }
      for (const [,src] of body.matchAll(/src="(\/images\/[^"]+\.(?:mp4|vtt))"/g)) assets.add(src);
      if (queue.length > 1200) throw Error("Unexpectedly large recursive route inventory");
    }));
    results.forEach((result,i)=>{if(result.status==="rejected")failures.push(batch[i]+" "+result.reason.message);});
  }
  assert.deepEqual(failures,[]);
  for (const asset of assets) {
    const response=await fetch(absolute(asset),{method:"HEAD"});
    assert.equal(response.status,200,asset);
    assert.ok(Number(response.headers.get("content-length")) > 0,asset);
  }
  console.log("Verified " + queue.length + " page URLs (" + related.size + " via page links) and " + assets.size + " linked assets.");
  assert.equal((await fetch(absolute("/explore/notices/computer-science"))).status,404);
  assert.equal((await fetch(absolute("/explore/news/category/unknown-category"))).status,404);
});

test("Publication archive search, dates, pagination and download", async () => {
  const first = await html("/explore/notices");
  assert.match(first,/Next page/);
  assert.match(await html("/explore/notices?page=2"),/Previous/);
  const matching = await html("/explore/notices/category/examination?from=2026-11-15&to=2026-11-15&q=routine");
  assert.match(matching,/Reading the examination routine/);
  const filtered = await html("/explore/notices/category/examination?from=2027-11-16");
  assert.match(filtered,/No publications match these filters/);
  const document = await fetch(absolute("/api/content/exam-routine-reading-guide/document"));
  assert.equal(document.status,200);
  assert.match(document.headers.get("content-disposition"),/^attachment;/);
  assert.match(await document.text(),/Alderwick University/);
  assert.equal((await fetch(absolute("/api/content/computer-science/document"))).status,404);
});

test("Homepage and office directory expose published records of the correct type", async () => {
  assert.match(await html("/"),/<a[^>]*href="\/departments\/computing"[^>]*>/);
  const directory = await html("/explore/contact/office-directory");
  assert.match(directory,/<a[^>]*href="\/explore\/administration\/registrars-office"[^>]*>/);
  assert.match(directory,/<a[^>]*href="\/explore\/library\/library-contact"[^>]*>/);
  assert.doesNotMatch(directory,/<a[^>]*href="\/explore\/careers\/faculty-studio-fellow"[^>]*>/);
  assert.doesNotMatch(directory,/<a[^>]*href="\/explore\/library\/opac-catalogue"[^>]*>/);
  assert.match(await html("/explore/services/sitemap"),/<a[^>]*href="\/explore\/careers\/faculty-studio-fellow"[^>]*>/);
});

test("Department timetable examples are independent and identified as illustrative", async () => {
  for (const topic of ["class-routine","examination-routine","academic-calendar"]) {
    const [computing, management] = await Promise.all([
      html(`/departments/computing/${topic}`), html(`/departments/management-studies/${topic}`),
    ]);
    assert.match(computing,/<caption>Illustrative schedule<\/caption>/);
    assert.match(management,/<caption>Illustrative schedule<\/caption>/);
    assert.match(computing,/<td>CS101 · Programming Fundamentals<\/td>/);
    assert.match(management,/<td>MGT101 · Organizations and Management<\/td>/);
    assert.doesNotMatch(management,/<td>CS101 · Programming Fundamentals<\/td>/);
  }
});

test("Released department routines replace examples and a late featured event stays on the homepage", {
  skip:process.env.ALLOW_DEMO_SMOKE === "1" ? false : "Use an isolated demo database and set ALLOW_DEMO_SMOKE=1.",
}, async () => {
  const accountList = await fetch(absolute("/api/auth/demo"));
  assert.equal(accountList.status,200);
  const {accounts} = await accountList.json();
  const account = accounts.find(value=>value.role === "superadmin");
  assert.ok(account,"The isolated database has a demo administrator.");
  const login = await fetch(absolute("/api/auth/login"),{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:account.email,password:account.password}),
  });
  assert.equal(login.status,200);
  const cookie = login.headers.get("set-cookie")?.split(";",1)[0];
  assert.ok(cookie);
  async function create(payload) {
    return fetch(absolute("/api/cms"),{
      method:"POST",headers:{cookie,"Content-Type":"application/json"},body:JSON.stringify({published:true,...payload}),
    });
  }
  const ids = [];
  async function publish(payload) {
    const response = await create(payload);
    assert.equal(response.status,201);
    const {item} = await response.json();
    ids.push(item.id);
  }
  const key = randomUUID();
  const department = {kind:"department",slug:`audit-department-${key}`,title:"Audit department",description:"Isolated publication check",body:"Department routine fixture."};
  try {
    assert.equal((await create({...department,meta:{section:"academics",classRoutine:'[["Monday","09:00"]]'}})).status,400);
    await publish({...department,meta:{section:"academics",classRoutine:'[["Monday","09:00","Systems workshop"]]'}});
    const routine = await html(`/departments/${department.slug}/class-routine`);
    assert.match(routine,/<caption>Class routine<\/caption>/);
    assert.match(routine,/<td>Systems workshop<\/td>/);
    assert.doesNotMatch(routine,/<caption>Illustrative schedule<\/caption>/);
    assert.match(await html(`/departments/${department.slug}/examination-routine`),/No schedule has been published for this department/);

    const date = new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Dhaka"}).format(new Date());
    for (let index=1;index<=4;index++) {
      await publish({kind:"event",slug:`audit-event-${key}-${index}`,title:`000 Audit event ${index}`,description:"Isolated homepage fixture",body:"Homepage schedule fixture.",
        meta:{section:"events",date,...(index===4 && {featured:"true"})}});
    }
    const homepage = await html("/");
    const events = [...homepage.matchAll(/<a[^>]*class="event-row"[^>]*href="([^"]+)"/g)].map(match=>match[1]);
    assert.equal(events.length,3);
    assert.ok(events.includes(`/explore/events/audit-event-${key}-1`));
    assert.ok(events.includes(`/explore/events/audit-event-${key}-2`));
    assert.ok(events.includes(`/explore/events/audit-event-${key}-4`));
  } finally {
    for (const id of ids) await fetch(absolute(`/api/cms/${id}`),{method:"DELETE",headers:{cookie}});
  }
});

test("Certificate verification returns public status without holder information", async () => {
  async function verify(reference, status=200) {
    const response=await fetch(absolute("/api/certificates/verify"),{
      method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({reference}),
    });
    assert.equal(response.status,status);
    return response.json();
  }
  const valid=await verify("au-demo-8m7k2xj4");
  assert.equal(valid.certificate.status,"valid");
  assert.deepEqual(Object.keys(valid.certificate).sort(),["award","demo","issuedOn","status"]);
  assert.equal((await verify("AU-DEMO-2QC9V6N3")).certificate.status,"revoked");
  assert.equal((await verify("AU-DEMO-UNKNOWN-CODE")).certificate,null);
  await verify("<invalid!!>",400);
});

test("Recruitment accepts a published vacancy, handles a retry and rejects an unknown vacancy", {
  skip:process.env.ALLOW_DEMO_SMOKE==="1" ? false : "Use an isolated demo database and set ALLOW_DEMO_SMOKE=1.",
},async () => {
  const reply=await fetch(absolute("/api/content?section=careers&kind=vacancy"));
  assert.equal(reply.status,200);
  const {items}=await reply.json();
  assert.ok(items.length);
  const vacancy=items.find(item=>item.slug==="faculty-studio-fellow");
  assert.ok(vacancy,"Expected the sample studio vacancy.");
  const fields={vacancySlug:vacancy.slug,name:"Phase 2 demo applicant",email:"recruitment-"+randomUUID()+"@example.test",
    statement:"This sample application verifies the public recruitment workflow using fictional details."};
  async function submit(payload) {
    return fetch(absolute("/api/recruitment"),{
      method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),
    });
  }
  assert.equal((await submit(fields)).status,202);
  assert.equal((await submit(fields)).status,202);
  assert.equal((await submit({...fields,vacancySlug:"absent-vacancy"})).status,404);
});

