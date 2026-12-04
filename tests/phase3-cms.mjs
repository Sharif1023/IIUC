import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import test from "node:test";

const base=process.env.TEST_BASE_URL || "http://127.0.0.1:3000";
const enabled=process.env.ALLOW_DEMO_SMOKE==="1";
const id=randomUUID();
const password="Cms-audit-fixture-2026";

async function call(path,{method="GET",body,cookie,form}={}) {
  const response=await fetch(new URL("/api/"+path,base),{
    method,
    headers:{...(body ? {"Content-Type":"application/json"} : {}), ...(cookie ? {cookie} : {})},
    body:form || (body ? JSON.stringify(body) : undefined),
  });
  const mime=response.headers.get("content-type") || "";
  const result=mime.includes("application/json") ? await response.json() : null;
  return {status:response.status,result,cookie:response.headers.get("set-cookie")?.split(";")[0],response};
}

async function expect(status,path,options) {
  const reply=await call(path,options);
  assert.equal(reply.status,status,`${options?.method || "GET"} ${path}: ${reply.result?.error || reply.status}`);
  return reply;
}
const post=(body,cookie)=>({method:"POST",body,cookie});
const patch=(body,cookie)=>({method:"PATCH",body,cookie});
const article=(slug)=>({
  workflow:true,slug,kind:"article",title:"Approved CMS rehearsal",
  description:"A fixture for university editorial integration.",
  body:"Review a sample publication before releasing it.",
  meta:{section:"about"},
});

test("Editorial review, revision isolation, scheduling, expiry and media",{
  skip:enabled ? false : "Set ALLOW_DEMO_SMOKE=1 for an isolated demonstration database.",
  timeout:180000,
},async t=>{
  const {result:{accounts}}=await expect(200,"auth/demo");
  const account=accounts.find(item=>item.role==="superadmin");
  assert.ok(account,"The isolated database must expose demo sign-in.");
  const admin=(await expect(200,"auth/login",post({email:account.email,password:account.password}))).cookie;
  const email="cms-editor-"+id+"@example.test";
  await expect(201,"administration/users",post({email,password,name:"CMS audit editor",roles:["content-editor"]},admin));
  const editor=(await expect(200,"auth/login",post({email,password}))).cookie;
  assert.ok(admin && editor);
  const draft=article("cms-phase3-"+id);
  let imagePath;
  let contentId;

  await t.test("Uploaded media require a published reference",async ()=>{
    const form=new FormData();
    const image=await readFile(new URL("../public/images/courtyard.webp",import.meta.url));
    form.set("file",new Blob([image],{type:"image/webp"}),"courtyard.webp");
    form.set("alt","Sample university courtyard");
    form.set("category","audit");
    const {result:{item}}=await expect(201,"media",{method:"POST",form,cookie:editor});
    assert.equal(item.type,"image");
    assert.match(item.url,/^\/api\/media\/files\//);
    imagePath=item.url.slice("/api/".length);
    await expect(404,imagePath);
    await expect(200,imagePath,{cookie:editor});
    draft.meta.image=item.url;
    const pdf=new FormData();
    const poster=await readFile(new URL("../public/documents/methods-in-practice-poster.pdf",import.meta.url));
    pdf.set("file",new Blob([poster],{type:"application/pdf"}),"poster.pdf");
    pdf.set("category","audit");
    const document=(await expect(201,"media",{method:"POST",form:pdf,cookie:editor})).result.item;
    assert.equal(document.type,"document");
    draft.meta.downloads=JSON.stringify([{href:document.url,label:"Sample poster"}]);
  });

  await t.test("Draft previews and approval writes respect permissions",async ()=>{
    draft.richText=[{type:"heading",text:"Editorial rehearsal"},{type:"ordered-list",items:["Draft","Review","Release"]}];
    draft.seo={title:"Editorial test page",description:"Approved metadata.",canonical:"/explore/about/"+draft.slug};
    const {result:{item}}=await expect(201,"cms",post(draft,editor));
    contentId=item.id;
    assert.equal(item.status,"draft");
    assert.equal(item.revision,1);
    assert.equal(item.published,false);
    await expect(404,"content/"+draft.slug);
    await expect(401,"cms/"+contentId);
    await expect(409,"cms/"+contentId+"/workflow",post({action:"publish"},admin));
    await expect(200,"cms/"+contentId+"/workflow",post({action:"submit"},editor));
    await expect(403,"cms/"+contentId+"/workflow",post({action:"approve"},editor));
    await expect(200,"cms/"+contentId+"/workflow",post({action:"approve"},admin));
    await expect(404,"content/"+draft.slug);
    await expect(200,"cms/"+contentId+"/workflow",post({action:"publish"},admin));
    const {result:{item:released}}=await expect(200,"content/"+draft.slug);
    assert.equal(released.meta.seoTitle,draft.seo.title);
    assert.deepEqual(JSON.parse(released.meta.richText),draft.richText);
    assert.equal(released.revision,undefined);
    await expect(200,imagePath);
    const [document]=JSON.parse(draft.meta.downloads);
    const downloadable=await expect(200,document.href.slice("/api/".length));
    assert.equal(downloadable.response.headers.get("content-type"),"application/pdf");
  });

  await t.test("A new draft leaves the active revision live until scheduled release",async ()=>{
    const {result:{item}}=await expect(200,"cms/"+contentId,patch({workflow:true,revision:1,title:"Approved next version"},editor));
    assert.equal(item.status,"draft");
    assert.equal(item.published,true);
    assert.equal(item.revision,2);
    await expect(409,"cms/"+contentId,patch({workflow:true,revision:1,title:"Conflicting edit"},editor));
    assert.equal((await expect(200,"content/"+draft.slug)).result.item.title,draft.title);
    await expect(200,"cms/"+contentId+"/workflow",post({action:"submit"},editor));
    await expect(200,"cms/"+contentId+"/workflow",post({action:"approve"},admin));
    const at=Date.now()+2500;
    const expiry=at+2500;
    await expect(200,"cms/"+contentId+"/workflow",post({action:"schedule",scheduledAt:new Date(at).toISOString(),expiresAt:new Date(expiry).toISOString()},admin));
    assert.equal((await expect(200,"content/"+draft.slug)).result.item.title,draft.title);
    await delay(Math.max(0,at-Date.now()+100));
    assert.equal((await expect(200,"content/"+draft.slug)).result.item.title,"Approved next version");
    await delay(Math.max(0,expiry-Date.now()+100));
    await expect(404,"content/"+draft.slug);
    const history=(await expect(200,"cms/"+contentId+"/revisions",{cookie:admin})).result;
    assert.deepEqual(history.revisions.map(item=>item.number),[2,1]);
    assert.ok(history.events.some(item=>item.action==="release"));
    assert.ok(history.events.some(item=>item.action==="expire"));
    assert.equal((await expect(200,"cms/"+contentId+"?revision=1",{cookie:editor})).result.item.title,draft.title);
    await expect(403,"cms/"+contentId,{method:"DELETE",cookie:editor});
    await expect(200,"cms/"+contentId,{method:"DELETE",cookie:admin});
    await expect(404,"cms/"+contentId,{cookie:admin});
    await expect(200,"cms/"+contentId+"/revisions",{cookie:admin});
    await expect(404,imagePath);
  });

  await t.test("Album revisions protect unpublished photos and render their own ordered images",async ()=>{
    const slug="cms-album-"+id;
    const images=[{src:"/api/"+imagePath,alt:"Album rehearsal courtyard",altBn:"প্রাঙ্গণ"},
      {src:"/images/library.webp",alt:"Album rehearsal library"}];
    const album={...article(slug),kind:"gallery",meta:{section:"galleries",galleryImages:JSON.stringify(images)}};
    await expect(400,"cms",post({...album,meta:{...album.meta,galleryImages:JSON.stringify([...images,images[0]])}},editor));
    const [document]=JSON.parse(draft.meta.downloads);
    await expect(400,"cms",post({...album,meta:{...album.meta,galleryImages:JSON.stringify([{src:document.href,alt:"Not a photo"}])}},editor));
    const {result:{item}}=await expect(201,"cms",post(album,editor));
    try {
      await expect(404,imagePath);
      await expect(404,"content/"+slug);
      await expect(200,"cms/"+item.id+"/workflow",post({action:"submit"},editor));
      await expect(200,"cms/"+item.id+"/workflow",post({action:"approve"},admin));
      await expect(200,"cms/"+item.id+"/workflow",post({action:"publish"},admin));
      const published=(await expect(200,"content/"+slug)).result.item;
      assert.deepEqual(JSON.parse(published.meta.galleryImages),images);
      await expect(200,imagePath);
      const response=await fetch(new URL("/explore/galleries/"+slug,base));
      assert.equal(response.status,200);
      const html=await response.text();
      assert.match(html,/<img[^>]+alt="Album rehearsal courtyard"/);
      assert.match(html,/aria-label="Next photo"/);
    } finally {
      await expect(200,"cms/"+item.id,{method:"DELETE",cookie:admin});
    }
    await expect(404,imagePath);
  });

  await t.test("The dashboard applies due notice releases and expiries before counting publications",async ()=>{
    const publishedCount=async ()=>(await expect(200,"administration/dashboard",{cookie:admin})).result.metrics.publishedNotices;
    const before=await publishedCount();
    const {result:{item}}=await expect(201,"cms",post({
      ...article("dashboard-notice-"+id),kind:"notice",meta:{section:"notices"},
    },editor));
    try {
      await expect(200,"cms/"+item.id+"/workflow",post({action:"submit"},editor));
      await expect(200,"cms/"+item.id+"/workflow",post({action:"approve"},admin));
      const at=Date.now()+1200, expiry=at+1800;
      await expect(200,"cms/"+item.id+"/workflow",post({action:"schedule",scheduledAt:new Date(at).toISOString(),expiresAt:new Date(expiry).toISOString()},admin));
      await delay(Math.max(0,at-Date.now()+100));
      assert.equal(await publishedCount(),before+1);
      await delay(Math.max(0,expiry-Date.now()+100));
      assert.equal(await publishedCount(),before);
    } finally {
      await expect(200,"cms/"+item.id,{method:"DELETE",cookie:admin});
    }
  });

  await t.test("Bulk actions validate and move the selection together",async ()=>{
    const first=(await expect(201,"cms",post(article("cms-bulk-one-"+id),editor))).result.item;
    const second=(await expect(201,"cms",post(article("cms-bulk-two-"+id),editor))).result.item;
    const ids=[first.id,second.id];
    assert.equal((await expect(200,"cms/bulk",post({action:"submit",ids},editor))).result.updated,2);
    await expect(409,"cms/bulk",post({action:"submit",ids},editor));
    await expect(200,"cms/bulk",post({action:"approve",ids},admin));
    await expect(200,"cms/bulk",post({action:"publish",ids},admin));
    await expect(200,"content/"+first.slug);
    await expect(200,"content/"+second.slug);
    await expect(200,"cms/bulk",post({action:"archive",ids},admin));
    await expect(404,"content/"+first.slug);
    await expect(404,"content/"+second.slug);
  });

  await t.test("Dedicated academic routes render released rich text",async ()=>{
    const targets=[
      ["faculty","faculties"], ["department","departments"], ["program","programs"], ["person","people"],
    ];
    const ids=[];
    try {
      for (const [kind] of targets) {
        const slug=`cms-${kind}-${id}`;
        const {result:{item}}=await expect(201,"cms",post({
          ...article(slug), kind, meta:{section:"academics"},
          richText:[{type:"heading",text:`${kind} editorial heading`},
            {type:"quote",text:"Academic editorial quotation"},
            {type:"ordered-list",items:["First academic item","Second academic item"]}],
        },editor));
        ids.push(item.id);
      }
      await expect(200,"cms/bulk",post({action:"submit",ids},editor));
      await expect(200,"cms/bulk",post({action:"approve",ids},admin));
      await expect(200,"cms/bulk",post({action:"publish",ids},admin));
      for (const [kind,path] of targets) {
        const response=await fetch(new URL(`/${path}/cms-${kind}-${id}`,base));
        assert.equal(response.status,200,path);
        const html=await response.text();
        assert.match(html,new RegExp(`<h3>${kind} editorial heading</h3>`),path);
        assert.match(html,/<blockquote>Academic editorial quotation<\/blockquote>/,path);
        assert.match(html,/<ol><li>First academic item<\/li><li>Second academic item<\/li><\/ol>/,path);
      }
    } finally {
      for (const publicationId of ids) await expect(200,"cms/"+publicationId,{method:"DELETE",cookie:admin});
    }
  });
});
