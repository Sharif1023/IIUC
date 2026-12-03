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

