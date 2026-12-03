import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

const demo = process.env.ALLOW_DEMO_SMOKE === "1";
const base = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEklEQVQImWP4cCzrw7EsBggFAD2mCIFuwayzAAAAAElFTkSuQmCC","base64");
function call(path, options={}) {return fetch(new URL(path,base),options);}
function json(method,data,cookie) {
  return {method,headers:{"Content-Type":"application/json",...(cookie && {cookie})},body:JSON.stringify(data)};
}
async function login(role) {
  const demoResponse=await call("/api/auth/demo");
  assert.equal(demoResponse.status,200);
  const {accounts}=await demoResponse.json();
  const account=accounts.find(item=>item.role===role);
  assert.ok(account,`No demonstration account for ${role}`);
  const response=await call("/api/auth/login",json("POST",{email:account.email,password:account.password}));
  assert.equal(response.status,200);
  const cookie=response.headers.get("set-cookie")?.split(";")[0];
  assert.ok(cookie,"A session cookie was not returned");
  return cookie;
}
function upload(cookie,bytes,type,filename) {
  const form=new FormData();
  form.set("file",new Blob([bytes],{type}),filename);
  form.set("alt","Verification fixture");
  form.set("category","Verification");
  return {method:"POST",headers:{cookie},body:form};
}

test("Media file validation, publishing exposure, replacement, and persistent metadata", {
  skip:!demo && "Set ALLOW_DEMO_SMOKE=1 for an isolated demonstration database.",
  timeout:120000,
},async()=>{
  const authorization=await login("superadmin");
  const student=await login("student");
  assert.equal((await call("/api/media")).status,401);
  assert.equal((await call("/api/media",{headers:{cookie:student}})).status,403);
  const policy=await call("/api/media",upload(authorization,new Uint8Array([1,2,3]),"image/png","invalid.png"));
  assert.equal(policy.status,415);

  const created=await call("/api/media",upload(authorization,png,"image/png","verification.png"));
  assert.equal(created.status,201);
  const {item:image}=await created.json();
  assert.equal(image.mimeType,"image/webp");
  assert.equal(image.type,"image");
  assert.equal((await call(image.url)).status,404);
  const internal=await call(image.url,{headers:{cookie:authorization}});
  assert.equal(internal.status,200);
  assert.equal(internal.headers.get("content-type"),"image/webp");
  assert.equal(internal.headers.get("x-content-type-options"),"nosniff");
  assert.equal((await internal.arrayBuffer()).byteLength,image.size);

  const updated=await call("/api/media/"+image.id,json("PATCH",{alt:"Updated alt",category:"Updated category"},authorization));
  assert.equal(updated.status,200);
  assert.equal((await updated.json()).item.alt,"Updated alt");
  const replacement=await call("/api/media/"+image.id,upload(authorization,png,"image/png","replacement.png"));
  assert.equal(replacement.status,200);
  assert.equal((await replacement.json()).item.url,image.url);
  const document=await readFile(new URL("../public/documents/methods-in-practice-poster.pdf",import.meta.url));
  const pdfResponse=await call("/api/media",upload(authorization,document,"application/pdf","verification.pdf"));
  assert.equal(pdfResponse.status,201);
  const {item:pdf}=await pdfResponse.json();
  assert.equal(pdf.mimeType,"application/pdf");
  assert.equal((await call(pdf.url)).status,404);

  const unrelatedVideo = await call("/api/media",json("POST",{videoUrl:"https://example.test/demo",alt:"Link",category:"Verification"},authorization));
  assert.equal(unrelatedVideo.status,201);
  const {item:video}=await unrelatedVideo.json();
  assert.equal(video.type,"video");
  assert.equal(video.url,null);
  assert.equal((await call("/api/media/"+video.id,{method:"DELETE",headers:{cookie:authorization}})).status,200);

  const entry=await call("/api/cms",json("POST",{
    workflow:true,kind:"article",slug:"media-verification-"+randomUUID(),title:"Media verification",description:"Demonstration",
    body:"Demonstration article only",meta:{section:"about",image:image.url,downloads:JSON.stringify([{label:"Example PDF",href:pdf.url}])},
  },authorization));
  assert.equal(entry.status,201);
  const {item:publication}=await entry.json();
  assert.equal((await call(image.url)).status,404);
  for (const action of ["submit","approve","publish"]) {
    const status=await call(`/api/cms/${publication.id}/workflow`,json("POST",{action},authorization));
    assert.equal(status.status,200,action);
  }
  const publishedHead=await call(image.url,{method:"HEAD"});
  assert.equal(publishedHead.status,200);
  assert.equal(publishedHead.headers.get("content-type"),"image/webp");
  const publishedPdf=await call(pdf.url);
  assert.equal(publishedPdf.status,200);
  assert.equal(publishedPdf.headers.get("content-type"),"application/pdf");
  assert.deepEqual(Buffer.from(await publishedPdf.arrayBuffer()),document);

  const linkedDelete=await call("/api/media/"+image.id,{method:"DELETE",headers:{cookie:authorization}});
  assert.equal(linkedDelete.status,409);
  assert.equal((await call(`/api/cms/${publication.id}/workflow`,json("POST",{action:"archive"},authorization))).status,200);
  assert.equal((await call(image.url)).status,404);
  assert.equal((await call(pdf.url)).status,404);

  const branded=await call("/api/media",upload(authorization,png,"image/png","branding.png"));
  assert.equal(branded.status,201);
  const {item:brand}=await branded.json();
  const config=await call("/api/administration/settings",{headers:{cookie:authorization}});
  assert.equal(config.status,200);
  const {settings}=await config.json();
  assert.equal(await call(brand.url).then(response=>response.status),404);
  try {
    const change=await call("/api/administration/settings",json("PATCH",{logoUrl:brand.url},authorization));
    assert.equal(change.status,200);
    assert.equal(await call(brand.url).then(response=>response.status),200);
    const usage=await call("/api/media/"+brand.id,{method:"DELETE",headers:{cookie:authorization}});
    assert.equal(usage.status,409);
  } finally {
    const restore=await call("/api/administration/settings",json("PATCH",{logoUrl:settings.logoUrl},authorization));
    assert.equal(restore.status,200);
  }
  assert.equal(await call(brand.url).then(response=>response.status),404);
  assert.equal((await call("/api/media/"+brand.id,{method:"DELETE",headers:{cookie:authorization}})).status,200);
});
