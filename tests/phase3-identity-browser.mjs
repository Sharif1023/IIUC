import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import test from "node:test";
import { chromium } from "playwright-core";

const origin=process.env.TEST_BASE_URL || "http://127.0.0.1:3000";
const fallback="C:/Program Files/Google/Chrome/Application/chrome.exe";
const executablePath=process.env.CHROME_PATH || (existsSync(fallback) ? fallback : undefined);
const enabled=process.env.ALLOW_PHASE3_IDENTITY_TESTS==="1";

test("mobile signup verification and reset from the login screen", {skip:!enabled,timeout:120000},async()=>{
  const browser=await chromium.launch({executablePath,headless:true});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844}});
    const email="identity-ui-"+randomUUID()+"@example.test";
    const password="Alderwick-identity-"+randomUUID();
    await page.goto(new URL("/portal/login",origin).href);
    await page.getByRole("button",{name:"Create an account"}).click();
    await page.getByLabel("Full name").fill("Identity browser QA");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password",{exact:true}).fill(password);
    await page.getByRole("button",{name:"Create account"}).click();
    await page.getByRole("link",{name:"Open demonstration link"}).click();
    await page.getByRole("button",{name:"Verify email",exact:true}).click();
    await page.getByText("Your email address has been verified.").waitFor();
    await page.getByRole("link",{name:"Continue to sign in"}).click();
    await page.getByRole("link",{name:"Forgot password?"}).click();
    await page.waitForURL("**/account/reset");
    await page.getByRole("heading",{name:"Reset your password",exact:true}).waitFor();
    await page.getByLabel("Email address").fill(email);
    const recovery=page.waitForResponse(response=>new URL(response.url()).pathname==="/api/auth/password-reset" &&
      response.request().method()==="POST");
    await page.getByRole("button",{name:"Request link"}).click();
    assert.equal((await recovery).status(),202);
    await page.getByRole("link",{name:"Open the demonstration link"}).click();
    await page.getByLabel("New password").fill("Alderwick-updated-"+randomUUID());
    await page.getByRole("button",{name:"Change password"}).click();
    await page.getByText("Your password has been updated.").waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  } finally {
    await browser.close();
  }
});
