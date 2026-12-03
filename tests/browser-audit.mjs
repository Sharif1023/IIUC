import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { chromium } from "playwright-core";

const base = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";
const demo = process.env.ALLOW_DEMO_SMOKE === "1";
const windowsChrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const executablePath = process.env.CHROME_PATH || (existsSync(windowsChrome) ? windowsChrome : undefined);
const widths = [360, 390, 430, 768, 1024, 1366, 1920];
const pages = [
  "/", "/apply", "/explore", "/explore/administration", "/explore/admissions/application-guide",
  "/explore/iqac/iqac-gallery", "/explore/notices", "/explore/library/opac-catalogue",
  "/explore/transport/bus-schedule", "/explore/services/campus-location",
  "/faculties/engineering-and-technology", "/departments/computing/curriculum",
  "/people", "/programs/computer-science", "/portal/login",
];
const desktopSections = ["About", "Academics", "Admissions", "Research", "Campus Life", "Resources"];
const url = path => new URL(path, base).href;

async function visit(page, path) {
  const response = await page.goto(url(path), {waitUntil:"domcontentloaded"});
  assert.equal(response.status(),200,path);
  await page.locator("main").waitFor();
}

test("Chromium responsive and functional audit", { timeout:240000 }, async t => {
  const browser = await chromium.launch({executablePath, headless:true});
  t.after(() => browser.close());

  await t.test("viewport matrix, headings and unique IDs", async () => {
    const page = await browser.newPage({reducedMotion:"reduce"});
    const issues = [];
    try {
      for (const width of widths) {
        await page.setViewportSize({width,height:900});
        for (const path of pages) {
          await visit(page,path);
          if (path === "/portal/login") await page.getByRole("heading",{level:1}).waitFor();
          const result = await page.evaluate(async()=>{
            await document.fonts.ready;
            const headingCount=document.querySelectorAll("main h1,header:not(.au-header) h1").length;
            const html=document.documentElement;
            const ids=[...document.querySelectorAll("[id]")].map(element=>element.id);
            const desktop=[...document.querySelectorAll(".mainbar > *")].filter(el=>el.getBoundingClientRect().width).map(el=>el.getBoundingClientRect());
            return {
              overflow:html.scrollWidth-innerWidth, headingCount,
              duplicates:[...new Set(ids.filter((id,index)=>ids.indexOf(id)!==index))],
              headerOverlap:desktop.some((rect,index)=>index>0 && desktop[index-1].right>rect.left+1),
            };
          });
          if (result.overflow>1 || result.headingCount!==1 || result.duplicates.length || result.headerOverlap) issues.push({width,path,...result});
        }
      }
      assert.deepEqual(issues,[]);
      t.diagnostic(`${widths.length * pages.length} viewport/page combinations with no horizontal overflow, header overlap or duplicate IDs.`);
    } finally { await page.close(); }
  });

  await t.test("keyboard mega menu, mobile menus, language and public search", async () => {
    const page=await browser.newPage({viewport:{width:1366,height:900},reducedMotion:"reduce"});
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    try {
      await visit(page,"/");
      const nav=page.getByRole("navigation",{name:"Main navigation"});
      for (const section of desktopSections) {
        const trigger=nav.getByRole("button",{name:section,exact:true});
        await trigger.focus();
        await page.keyboard.press("Enter");
        const links=page.locator(".mega-links a");
        await links.first().waitFor();
        const hrefs=await links.evaluateAll(elements=>elements.map(el=>el.getAttribute("href")));
        for (const href of hrefs) assert.equal((await page.request.get(href.startsWith("/") ? url(href) : href)).status(),200,href);
        await page.keyboard.press("Tab");
        assert.equal(await links.first().evaluate(el=>document.activeElement===el),true,section+" keyboard enters its disclosure");
        await page.keyboard.press("Escape");
        assert.equal(await trigger.evaluate(el=>document.activeElement===el),true,section+" Escape restores focus");
      }
      const search=page.getByRole("button",{name:"Search website"});
      await search.click();
      const query=page.getByRole("searchbox",{name:"Search terms"});
      await query.fill("Computer Science");
      await page.getByRole("dialog").getByRole("link",{name:/computer science/i}).first().waitFor();
      await query.fill("no-matching-publication-"+randomUUID());
      await page.getByText("No matching results.").waitFor();
      await page.keyboard.press("Escape");
      assert.equal(await search.evaluate(el=>document.activeElement===el),true);
      const language=page.getByRole("button",{name:"Switch language to Bengali"});
      await language.click();
      await page.locator("html[lang=bn]").waitFor();
      await page.reload();
      await page.getByRole("button",{name:"Switch language to English"}).click();
      await page.locator("html[lang=en]").waitFor();
      await page.setViewportSize({width:360,height:900});
      const toggle=page.getByRole("button",{name:"Toggle navigation"});
      for (const section of desktopSections) {
        await toggle.click();
        const mobile=page.getByRole("navigation",{name:"Mobile navigation"});
        await mobile.getByRole("button",{name:section,exact:true}).click();
        await mobile.getByRole("link").first().focus();
        await page.keyboard.press("Escape");
        await mobile.waitFor({state:"hidden"});
        assert.equal(await toggle.evaluate(el=>document.activeElement===el),true,section+" mobile Escape restores focus");
      }
      assert.deepEqual(errors,[]);
    } finally { await page.close(); }
  });

  await t.test("homepage carousel, notices, finder, film and subscription", async () => {
    const page=await browser.newPage({viewport:{width:1366,height:900},reducedMotion:"reduce"});
    try {
      await visit(page,"/");
      const hero=page.locator(".au-hero h1");
      const first=await hero.innerText();
      await page.getByRole("button",{name:"Next slide"}).click();
      assert.notEqual(await hero.innerText(),first);
      await page.getByRole("button",{name:"Previous slide"}).click();
      assert.equal(await hero.innerText(),first);
      const notice=page.locator(".notice-title");
      const initialNotice=await notice.innerText();
      await page.getByRole("button",{name:"Next notice"}).click();
      assert.notEqual(await notice.innerText(),initialNotice);
      await page.getByRole("button",{name:"Previous notice"}).click();
      assert.equal(await notice.innerText(),initialNotice);
      await page.getByRole("button",{name:"Campus on film"}).click();
      const video=page.locator("dialog video");
      await video.evaluate(async element=>{ await element.play(); });
      assert.ok(await video.evaluate(element=>element.videoWidth>0 && element.textTracks.length>0));
      await page.keyboard.press("Escape");
      await page.locator("dialog").waitFor({state:"hidden"});
      const finder=page.locator(".finder-form");
      await finder.locator("select").selectOption("Postgraduate");
      await finder.getByRole("searchbox").fill("data");
      await finder.getByRole("button").click();
      await page.getByRole("link",{name:/data science/i}).first().waitFor();
      const href=await page.locator("main").getByRole("link",{name:/data science/i}).first().getAttribute("href");
      assert.ok(href.includes("data-science"));
      await page.reload();
      await page.locator("main").getByRole("link",{name:/data science/i}).first().waitFor();
      if (demo) {
        const newsletter=page.locator("footer .newsletter");
        const email=newsletter.getByRole("textbox",{name:"Email address"});
        await email.fill("invalid");
        assert.equal(await email.evaluate(el=>el.checkValidity()),false);
        await email.fill("browser-audit-"+randomUUID()+"@example.test");
        await newsletter.getByRole("button",{name:"Subscribe"}).click();
        await newsletter.getByText("Subscription saved.").waitFor();
      }
    } finally { await page.close(); }
  });

  await t.test("all ten roles sign in through the portal and expose only their navigation", {
    skip: demo ? false : "Set ALLOW_DEMO_SMOKE=1 with an isolated demo database.",
  },async ()=>{
    const page=await browser.newPage({viewport:{width:430,height:900},reducedMotion:"reduce"});
    const roles=["applicant","student","teacher","department","admin","exam","finance","hr","library","superadmin"];
    try {
      for (const role of roles) {
        await visit(page,"/portal/login?role="+role);
        await page.getByRole("combobox",{name:"Demo account role"}).selectOption(role);
        await page.getByRole("button",{name:"Enter demo"}).click();
        await page.waitForURL(/\/portal\/dashboard$/);
        await page.locator("#portal-main").waitFor();
        const {user}=await (await page.request.get(url("/api/auth/me"))).json();
        assert.equal(user.role,role);
        const drawer=page.getByRole("button",{name:"Open portal navigation"});
        await drawer.click();
        const menu=page.getByRole("dialog",{name:"Portal navigation"});
        const hrefs=await menu.getByRole("link").evaluateAll(links=>links.map(link=>link.getAttribute("href")));
        assert.ok(hrefs.includes("/portal/profile") && hrefs.includes("/portal/notifications") && hrefs.includes("/portal/modules"),role);
        assert.equal(hrefs.includes("/portal/applications"),role==="applicant",role);
        assert.equal(hrefs.includes("/portal/review"),role==="admin" || role==="superadmin",role);
        assert.equal(hrefs.includes("/portal/content"),role==="superadmin",role);
        await menu.getByRole("button",{name:"Sign out"}).click();
        await page.getByRole("button",{name:"Enter demo"}).waitFor();
        assert.equal((await (await page.request.get(url("/api/auth/me"))).json()).user,null);
      }
    } finally { await page.close(); }
  });
});

