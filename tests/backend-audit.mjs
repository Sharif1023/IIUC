import assert from "node:assert/strict";
import test from "node:test";
import { hashPassword, verifyPassword } from "../src/server/password.ts";

const base = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";
const demo = process.env.ALLOW_DEMO_SMOKE === "1";
const demoIdentityRoles = {
  applicant: "applicant",
  student: "student",
  teacher: "teacher",
  department: "department-head",
  admin: "admission-officer",
  exam: "examination-controller",
  finance: "finance-admin",
  hr: "hr-admin",
  library: "librarian",
  superadmin: "superadmin",
};

async function request(path, options = {}) {
  return fetch(new URL("/api/" + path, base), { signal: AbortSignal.timeout(12000), ...options });
}

async function post(path, body, contentType = "application/json; charset=utf-8") {
  return request(path, { method: "POST", headers: { "Content-Type": contentType }, body });
}

test("Server validates JSON media type, encoding, shape, and byte limits", async () => {
  const reference = JSON.stringify({ reference: "AU-DEMO-UNKNOWN-CODE" });
  assert.equal((await post("certificates/verify", reference)).status, 200);
  assert.equal((await post("certificates/verify", reference, "text/plain")).status, 415);
  assert.equal((await post("certificates/verify", reference, "application/json-example")).status, 415);
  for (const body of ["{", "[]", JSON.stringify({ reference: "invalid\0reference" })]) {
    const reply = await post("certificates/verify", body);
    assert.equal(reply.status, 400);
    assert.equal(typeof (await reply.json()).error, "string");
    assert.match(reply.headers.get("cache-control") ?? "", /no-store/);
  }
  const oversized = JSON.stringify({ reference: "ক".repeat(45000) });
  assert.equal((await post("certificates/verify", oversized)).status, 413);
  const encoded = new TextEncoder().encode(oversized);
  const stream = new ReadableStream({
    start(controller) {
      for (let position = 0; position < encoded.length; position += 8192) {
        controller.enqueue(encoded.subarray(position, position + 8192));
      }
      controller.close();
    },
  });
  const chunked = await request("certificates/verify", {
    method: "POST", duplex: "half", headers: { "Content-Type": "application/json" }, body: stream,
  });
  assert.equal(chunked.status, 413);
});

test("Search ranks an exact title first and preserves Bengali results", async () => {
  const english = await request("search?" + new URLSearchParams({ q: "library   services" }));
  assert.equal(english.status, 200);
  assert.equal((await english.json()).results[0]?.title, "Library services");
  const program = await request("content/computer-science");
  assert.equal(program.status, 200);
  const { item } = await program.json();
  assert.ok(item.meta.titleBn);
  const bengali = await request("search?" + new URLSearchParams({ q: item.meta.titleBn, lang: "bn" }));
  assert.equal((await bengali.json()).results[0]?.title, item.meta.titleBn);
});

test("Password verification fails closed for missing and malformed storage records", async () => {
  const password = "illustrative test password";
  const encoded = await hashPassword(password);
  assert.equal(await verifyPassword(password, encoded), true);
  assert.equal(await verifyPassword("different test password", encoded), false);
  assert.equal(await verifyPassword(password), false);
  assert.equal(await verifyPassword(password, "malformed"), false);
  assert.equal(await verifyPassword(password, encoded.slice(0, -2)), false);
});

test("Every role has server-derived identity and the appropriate API scope", {
  skip:demo ? false : "Use the isolated demo server with ALLOW_DEMO_SMOKE=1.",
}, async () => {
  const directory = await request("auth/demo");
  assert.equal(directory.status, 200);
  const { accounts } = await directory.json();
  assert.deepEqual(accounts.map(account=>account.role).sort(), Object.keys(demoIdentityRoles).sort());
  const unauthenticated = await request("applications");
  assert.equal(unauthenticated.status, 401);
  assert.equal((await request("cms")).status, 401);
  assert.equal((await request("profile", { method: "PATCH" })).status, 401);
  for (const account of accounts) {
    const login = await post("auth/login", JSON.stringify({ email: account.email, password: account.password }));
    assert.equal(login.status, 200, account.role);
    const setCookie = login.headers.get("set-cookie") ?? "";
    assert.match(setCookie, /; HttpOnly/i, account.role);
    assert.match(setCookie, /; SameSite=lax/i, account.role);
    assert.match(login.headers.get("cache-control") ?? "", /no-store/);
    const headers = { cookie: setCookie.split(";")[0] };
    const profile = await request("auth/me", { headers });
    const { user } = await profile.json();
    assert.equal(user.role, account.role);
    assert.deepEqual(Object.keys(user).sort(), [
      "email", "emailVerified", "id", "mfaAvailable", "mfaEnabled", "name", "permissions", "role", "roles",
    ]);
    assert.equal(user.email, account.email);
    assert.equal(typeof user.id, "string");
    assert.equal(typeof user.name, "string");
    assert.equal(user.emailVerified, true);
    assert.equal(user.mfaAvailable, false);
    assert.equal(user.mfaEnabled, false);
    assert.deepEqual(user.roles, [demoIdentityRoles[account.role]]);
    assert.ok(Array.isArray(user.permissions) && user.permissions.every(permission => typeof permission === "string"));
    assert.equal((await request("notifications", { headers })).status, 200, account.role);
    const canReadApplications = ["applicant", "admin", "superadmin"].includes(account.role);
    assert.equal((await request("applications", { headers })).status, canReadApplications ? 200 : 403, account.role);
    assert.equal((await request("cms", { headers })).status, account.role === "superadmin" ? 200 : 403, account.role);
    const search = await request("search?q=application%20review", { headers });
    const { results } = await search.json();
    assert.equal(results.some(result=>result.href==="/portal/review"), ["admin","superadmin"].includes(account.role));
    assert.equal((await request("auth/logout", { method: "POST", headers })).status, 200);
    assert.equal((await (await request("auth/me", { headers })).json()).user, null);
  }
});
