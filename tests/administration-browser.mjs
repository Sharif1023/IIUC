import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { chromium } from "playwright-core";

const baseURL = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";
const executablePath = process.env.CHROME_PATH || (existsSync("C:/Program Files/Google/Chrome/Application/chrome.exe") ? "C:/Program Files/Google/Chrome/Application/chrome.exe" : undefined);
const demo = process.env.ALLOW_DEMO_SMOKE === "1";

const heading = (page, name) => page.getByRole("heading", { level:1, name });
async function visit(page, path) {
  const response = await page.goto(path, {waitUntil:"domcontentloaded"});
  assert.equal(response.status(),200,path);
}
async function signIn(context, role) {
  const demoResponse = await context.request.get("/api/auth/demo");
  assert.equal(demoResponse.status(),200);
  const {accounts} = await demoResponse.json();
  const account = accounts.find(user => user.role===role);
  assert.ok(account, "Demo account exists");
  const login = await context.request.post("/api/auth/login", {data:{email:account.email,password:account.password}});
  assert.equal(login.status(),200);
}

test("Administrative console capability gate, dashboard, and persistent settings", {
  timeout:120000,
  skip:!demo && "Set ALLOW_DEMO_SMOKE=1 for an isolated demonstration database.",
}, async t => {
  const browser = await chromium.launch({executablePath,headless:true});
  t.after(() => browser.close());
  const visitor = await browser.newContext({baseURL});
  const visitorPage = await visitor.newPage();
  await visit(visitorPage,"/administration");
  await visitorPage.getByRole("link",{name:"Sign in",exact:true}).waitFor();
  await signIn(visitor,"student");
  await visit(visitorPage,"/administration");
  await heading(visitorPage,"Administration access required").waitFor();
  assert.equal((await visitor.request.get("/api/administration/settings")).status(),403);
  await visitor.close();

  const administration = await browser.newContext({baseURL,viewport:{width:1366,height:900}});
  const page = await administration.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await signIn(administration,"superadmin");
  await visit(page,"/administration");
  await heading(page,"Administration overview").waitFor();
  await page.getByRole("heading",{name:"Financial overview"}).waitFor();
  const values = await page.locator(".ad-metric strong").allTextContents();
  assert.equal(values.length,8);
  for(const value of values) assert.match(value,/^\d[\d,.]*$/);
  const dashboard = await administration.request.get("/api/administration/dashboard");
  assert.equal(dashboard.status(),200);
  const {permissions} = await dashboard.json();
  if (!permissions.includes("cms.read")) {
    await visit(page,"/administration/content");
    await heading(page,"Permission required").waitFor();
    assert.equal(await page.getByRole("navigation",{name:"Administration navigation"}).getByRole("link",{name:"Website content"}).count(),0);
  }

  const settings = await administration.request.get("/api/administration/settings");
  assert.equal(settings.status(),200);
  const {settings:original} = await settings.json();
  const unique = "Administration browser verification " + randomUUID();
  try {
    await visit(page,"/administration/settings");
    await heading(page,"University settings").waitFor();
    const footer = page.getByRole("textbox",{name:"Footer text",exact:true});
    await footer.fill(unique);
    await page.getByRole("button",{name:"Save changes",exact:true}).click();
    await page.getByRole("status").getByText("Changes saved.").waitFor();
    const saved = await administration.request.get("/api/administration/settings");
    assert.equal((await saved.json()).settings.footerText,unique);
    await visit(page,"/");
    await page.locator("footer").getByText(unique,{exact:true}).waitFor();
  } finally {
    const restored = await administration.request.patch("/api/administration/settings",{data:{footerText:original.footerText}});
    assert.equal(restored.status(),200);
  }

  const homepage = await administration.request.get("/api/administration/homepage");
  assert.equal(homepage.status(),200);
  const {sections} = await homepage.json();
  const heroTitle = "Verified homepage title " + randomUUID();
  const customTitle = "Verified homepage section " + randomUUID();
  const customHeading = page.getByRole("heading",{name:customTitle,exact:true,level:2});
  try {
    await visit(page,"/administration/homepage");
    await page.getByText("Content for hero carousel",{exact:true}).click();
    await page.getByRole("textbox",{name:"Heading",exact:true}).fill(heroTitle);
    await page.getByRole("button",{name:"Save changes",exact:true}).click();
    await page.getByRole("status").getByText("Changes saved.").waitFor();
    const updated=await administration.request.get("/api/administration/homepage");
    assert.equal((await updated.json()).sections.find(section=>section.key==="hero").heading,heroTitle);
    await visit(page,"/");
    await heading(page,heroTitle).waitFor();
    await visit(page,"/administration/homepage");
    await page.getByRole("button",{name:"Add homepage section"}).click();
    const custom=page.locator("details.ad-homepage-details").last();
    await custom.getByRole("textbox",{name:"Heading",exact:true}).fill(customTitle);
    await custom.getByRole("textbox",{name:"Description",exact:true}).fill("Public custom section content.");
    await page.getByRole("button",{name:"Save changes",exact:true}).click();
    await page.getByRole("status").getByText("Changes saved.").waitFor();
    await visit(page,"/");
    await customHeading.waitFor();
    await page.getByText("Public custom section content.",{exact:true}).waitFor();
    await visit(page,"/administration/homepage");
    await page.getByRole("button",{name:`Remove ${customTitle}`,exact:true}).click();
    await page.getByRole("button",{name:"Save changes",exact:true}).click();
    await page.getByRole("status").getByText("Changes saved.").waitFor();
    await visit(page,"/");
    assert.equal(await customHeading.count(),0);
  } finally {
    const latest=await administration.request.get("/api/administration/homepage");
    const {sections:current}=await latest.json();
    const remove=current.filter(section=>section.heading===customTitle).map(section=>section.key);
    const originalSections=sections.map(section=>section.key==="hero"?{...section,heading:section.heading||""}:section);
    const restored=await administration.request.patch("/api/administration/homepage",{data:{sections:originalSections,remove}});
    assert.equal(restored.status(),200);
  }

  await page.setViewportSize({width:360,height:800});
  await visit(page,"/administration");
  await heading(page,"Administration overview").waitFor();
  await page.getByRole("button",{name:"Open administration navigation"}).click();
  await page.getByRole("navigation",{name:"Administration navigation"}).getByRole("link",{name:"Navigation",exact:true}).click();
  await heading(page,"Navigation").waitFor();
  await page.getByRole("button",{name:"Add menu",exact:true}).waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Mobile console fits the viewport");
  const navigation=await administration.request.get("/api/administration/navigation");
  assert.equal(navigation.status(),200);
  const {menus}=await navigation.json();
  const linkLabel="Verification navigation";
  try {
    await page.getByRole("button",{name:"Add menu",exact:true}).click();
    const panel=page.locator(".ad-form > fieldset > .ad-panel").last();
    await panel.getByRole("textbox",{name:"Label",exact:true}).fill(linkLabel);
    await panel.getByRole("textbox",{name:"Destination",exact:true}).fill("/explore/about");
    await panel.getByRole("combobox",{name:"Placement",exact:true}).selectOption("footer");
    await page.getByRole("button",{name:"Save changes",exact:true}).click();
    await page.getByRole("status").getByText("Changes saved.").waitFor();
    await visit(page,"/");
    await page.locator("footer").getByRole("link",{name:linkLabel,exact:true}).waitFor();
  } finally {
    const restored=await administration.request.patch("/api/administration/navigation",{data:{menus}});
    assert.equal(restored.status(),200);
  }
  assert.deepEqual(errors,[]);
  await administration.close();
});

test("Website editor workflow and media library through the browser", {
  timeout:120000,
  skip:!demo && "Set ALLOW_DEMO_SMOKE=1 for an isolated demonstration database.",
}, async t => {
  const browser = await chromium.launch({executablePath,headless:true});
  t.after(() => browser.close());
  const administration = await browser.newContext({baseURL,viewport:{width:1366,height:900}});
  const page = await administration.newPage();
  await signIn(administration,"superadmin");
  const dashboard = await administration.request.get("/api/administration/dashboard");
  assert.equal(dashboard.status(),200);
  const {permissions} = await dashboard.json();
  if (!permissions.includes("cms.write") || !permissions.includes("media.manage")) {
    t.skip("The running preview has the legacy capability set.");
    return;
  }

  const title = "Editorial verification " + randomUUID();
  await visit(page,"/administration/content");
  await heading(page,"Website content").waitFor();
  await page.getByRole("button",{name:"New publication",exact:true}).click();
  const editor = page.getByRole("dialog",{name:"New publication"});
  await editor.getByRole("textbox",{name:"Title",exact:true}).fill(title);
  const slug = await editor.getByRole("textbox",{name:"URL slug",exact:true}).inputValue();
  await editor.getByRole("textbox",{name:"Summary",exact:true}).fill("Summary for the editorial verification.");
  await editor.getByRole("textbox",{name:"Plain body",exact:true}).fill("Fallback text for the editorial verification.");
  await editor.getByRole("button",{name:"Add text block",exact:true}).click();
  await editor.getByRole("textbox",{name:"Text",exact:true}).fill("Rich content for the editorial verification.");
  await editor.getByRole("button",{name:"Create draft",exact:true}).click();
  await page.getByText("Publication created.",{exact:true}).waitFor();
  assert.equal((await administration.request.get(`/explore/about/${slug}`)).status(),404);
  await page.getByRole("searchbox",{name:"Search publications"}).fill(title);
  const workflow = page.getByRole("combobox",{name:"Workflow for " + title,exact:true});
  for (const [action,label] of [["submit","Submit for review"],["approve","Approve"],["publish","Publish"]]) {
    await workflow.selectOption(action);
    const modal = page.getByRole("dialog",{name:label,exact:true});
    await modal.getByRole("textbox",{name:"Workflow note"}).fill("Browser workflow verification");
    await modal.getByRole("button",{name:label,exact:true}).click();
    await modal.waitFor({state:"hidden"});
  }
  const publication = await administration.request.get(`/explore/about/${slug}`);
  assert.equal(publication.status(),200);
  assert.match(await publication.text(),/Rich content for the editorial verification/);
  await page.getByRole("button",{name:"Revision history for "+title,exact:true}).click();
  const revisions=page.getByRole("dialog",{name:"Revision history",exact:true});
  await revisions.getByRole("button",{name:/Revision 1/}).waitFor();
  await revisions.getByRole("button",{name:"Close dialog",exact:true}).click();

  await visit(page,"/administration/media");
  await page.getByRole("button",{name:"Add media",exact:true}).click();
  const add = page.getByRole("dialog",{name:"Add media",exact:true});
  const fileName = "administration-verification-" + randomUUID() + ".png";
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEklEQVQImWP4cCzrw7EsBggFAD2mCIFuwayzAAAAAElFTkSuQmCC","base64");
  await add.getByLabel("File",{exact:true}).setInputFiles({name:fileName,mimeType:"image/png",buffer:png});
  await add.getByRole("textbox",{name:"Alt text or description"}).fill("Small test image");
  await add.getByRole("textbox",{name:"Category",exact:true}).fill("Verification");
  await add.getByRole("button",{name:"Add media",exact:true}).click();
  await page.getByText("Media added.",{exact:true}).waitFor();
  await page.getByRole("searchbox",{name:"Search media"}).fill(fileName);
  await page.getByRole("button",{name:"Preview "+fileName,exact:true}).click();
  const preview=page.getByRole("dialog",{name:fileName,exact:true});
  await preview.getByRole("img",{name:"Small test image",exact:true}).waitFor();
  const file = await preview.getByRole("link",{name:"Open file"}).getAttribute("href");
  assert.equal((await administration.request.get(file)).status(),200);
  const response=await administration.request.post("/api/media",{multipart:{
    file:{name:"second-"+fileName,mimeType:"image/png",buffer:png},alt:"Second album photo",
  }});
  assert.equal(response.status(),201);
  const {item:second}=await response.json();
  await visit(page,"/administration/content");
  await page.getByRole("button",{name:"New publication",exact:true}).click();
  const album=page.getByRole("dialog",{name:"New publication"});
  const albumTitle="Album verification "+randomUUID();
  await album.getByRole("combobox",{name:"Content preset",exact:true}).selectOption({label:"Gallery"});
  await album.getByRole("textbox",{name:"Title",exact:true}).fill(albumTitle);
  const albumSlug=await album.getByRole("textbox",{name:"URL slug",exact:true}).inputValue();
  await album.getByRole("textbox",{name:"Summary",exact:true}).fill("An independent photo collection.");
  await album.getByRole("textbox",{name:"Plain body",exact:true}).fill("An editorial album for this verification.");
  for (const asset of [file.split("/").at(-1),second.id]) {
    await album.getByRole("button",{name:"Choose from media library",exact:true}).click();
    await album.getByRole("combobox",{name:"Reuse media",exact:true}).selectOption(asset);
    await album.getByRole("button",{name:"Add to album",exact:true}).click();
  }
  await album.getByRole("button",{name:"Move photo 2 up",exact:true}).click();
  await album.getByRole("button",{name:"Create draft",exact:true}).click();
  await page.getByText("Publication created.",{exact:true}).waitFor();
  await page.getByRole("searchbox",{name:"Search publications"}).fill(albumTitle);
  const albumWorkflow=page.getByRole("combobox",{name:"Workflow for "+albumTitle,exact:true});
  for (const [action,label] of [["submit","Submit for review"],["approve","Approve"],["publish","Publish"]]) {
    await albumWorkflow.selectOption(action);
    const modal=page.getByRole("dialog",{name:label,exact:true});
    await modal.getByRole("button",{name:label,exact:true}).click();
    await modal.waitFor({state:"hidden"});
  }
  const publicViewer=await browser.newContext({baseURL});
  try {
    const published=await publicViewer.newPage();
    await visit(published,"/explore/galleries/"+albumSlug);
    await published.getByRole("img",{name:"Second album photo",exact:true}).waitFor();
    await published.getByRole("button",{name:"Next photo",exact:true}).click();
    await published.getByRole("img",{name:"Small test image",exact:true}).waitFor();
  } finally {
    await publicViewer.close();
    const data=await administration.request.get("/api/cms");
    const {items}=await data.json();
    const record=items.find(item=>item.slug===albumSlug);
    if (record) assert.equal((await administration.request.delete("/api/cms/"+record.id)).status(),200);
  }
  await administration.close();
});

test("Delegated identity administrators see read-only controls",{
  timeout:120000,
  skip:!demo && "Set ALLOW_DEMO_SMOKE=1 for an isolated demonstration database.",
},async t=>{
  const browser=await chromium.launch({executablePath,headless:true});
  t.after(()=>browser.close());
  const administration=await browser.newContext({baseURL});
  await signIn(administration,"superadmin");
  const roles=await administration.request.get("/api/administration/roles");
  assert.equal(roles.status(),200);
  const original=(await roles.json()).roles.find(role=>role.code==="auditor").permissions;
  try {
    const adjusted=await administration.request.patch("/api/administration/roles/auditor",{data:{permissions:[...new Set([...original,"identity.manage"])]}});
    assert.equal(adjusted.status(),200);
    const email="identity-browser-"+randomUUID()+"@example.test", password="Identity-browser-QA-2026";
    const created=await administration.request.post("/api/administration/users",{data:{name:"Delegated identity viewer",email,password,roles:["auditor"]}});
    assert.equal(created.status(),201);
    const viewer=await browser.newContext({baseURL});
    const session=await viewer.request.post("/api/auth/login",{data:{email,password}});
    assert.equal(session.status(),200);
    const page=await viewer.newPage();
    await visit(page,"/administration/users");
    await page.getByRole("table").getByText(email,{exact:true}).waitFor();
    assert.equal(await page.getByRole("button",{name:/Create user|^Edit /}).count(),0);
    await visit(page,"/administration/roles");
    await page.getByRole("table").getByRole("row").filter({hasText:"Read-only Auditor"}).waitFor();
    assert.equal(await page.getByRole("button",{name:"Edit permissions",exact:true}).count(),0);
    assert.equal((await viewer.request.patch("/api/administration/roles/auditor",{data:{permissions:original}})).status(),403);
    await viewer.close();
  } finally {
    const restored=await administration.request.patch("/api/administration/roles/auditor",{data:{permissions:original}});
    assert.equal(restored.status(),200);
    await administration.close();
  }
});

