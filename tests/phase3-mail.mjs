import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, readFile, realpath, rm } from "node:fs/promises";
import { createServer } from "node:https";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import test from "node:test";

const enabled = process.env.ALLOW_PHASE3_MAIL_TESTS === "1";
const universityOrigin = "https://university.example.test";

async function api(base, path, { body, cookie, method = "POST" } = {}) {
  try {
    const response = await fetch(new URL(`/api/${path}`, base), {
      method,
      headers: { "Content-Type": "application/json", ...(cookie ? { cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(45000),
    });
    return { status: response.status, payload: await response.json(), session: response.headers.get("set-cookie")?.split(";")[0] };
  } catch (cause) {
    throw new Error(`${method} /api/${path} failed.`, { cause });
  }
}

async function withApplication(directory, settings, run) {
  const server = spawn(process.execPath, [join("node_modules", "next", "dist", "bin", "next"), "start", "-p", "0", "-H", "127.0.0.1"], {
    env: {
      ...process.env, DATABASE_URL: "", PGLITE_DATA_DIR: directory, DEMO_ACCOUNTS: "true",
      BOOTSTRAP_ADMIN_EMAIL: "", BOOTSTRAP_ADMIN_PASSWORD: "", SESSION_COOKIE_SECURE: "false",
      AUTH_MFA_KEY: "", AUTH_APPLICANT_REGISTRATION: "true", AUTH_REQUIRE_EMAIL_VERIFICATION: "true",
      AUTH_DEMO_DELIVERY: "false", AUTH_MAIL_WEBHOOK_URL: "", AUTH_MAIL_WEBHOOK_SECRET: "",
      APP_ORIGIN: universityOrigin, NEXT_TELEMETRY_DISABLED: "1", ...settings,
    },
    stdio: ["ignore", "pipe", "pipe"], windowsHide: true,
  });
  const exited = new Promise(resolve => server.once("close", resolve));
  let logs = "";
  let startupTimeout;
  server.stderr.on("data", chunk => { logs += chunk; });
  try {
    const base = await new Promise((resolve, reject) => {
      startupTimeout = setTimeout(() => reject(new Error("The isolated application did not start.")), 20000);
      server.once("error", reject);
      server.once("exit", () => reject(new Error(`The isolated application exited during startup.\n${logs}`)));
      server.stdout.on("data", chunk => {
        logs += chunk;
        const local = logs.match(/Local:\s+(http:\/\/127\.0\.0\.1:\d+)/);
        if (local) resolve(local[1]);
      });
    });
    await run(base);
  } finally {
    clearTimeout(startupTimeout);
    if (server.pid) {
      if (server.exitCode === null) server.kill();
      await exited;
    }
  }
}

test("required verification through a trusted HTTPS mail webhook", { skip: !enabled, timeout: 180000 }, async () => {
  const tempRoot = await realpath(tmpdir());
  const temporary = await mkdtemp(join(tempRoot, "alderwick-mail-test-"));
  const key = join(temporary, "localhost.key"), cert = join(temporary, "localhost.crt");
  const registration = { name: "Webhook QA", email: `${randomUUID()}@example.test`, password: `Initial-${randomUUID()}` };
  const sender = "registrar@example.test";
  const secret = randomBytes(32).toString("base64url");
  const deliveries = [];
  let webhook;
  try {
    execFileSync(process.env.QA_OPENSSL_PATH || "openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1",
      "-subj", "/CN=127.0.0.1", "-addext", "subjectAltName=IP:127.0.0.1", "-keyout", key, "-out", cert], { stdio: "ignore" });
    webhook = createServer({ key: await readFile(key), cert: await readFile(cert) }, async (request, response) => {
      if (request.method !== "POST" || request.url !== "/deliver" || request.headers.authorization !== `Bearer ${secret}`) {
        response.writeHead(403).end();
        return;
      }
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      deliveries.push(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      response.writeHead(204).end();
    });
    webhook.listen(0, "127.0.0.1");
    await once(webhook, "listening");
    const database = join(temporary, "database");
    await withApplication(database, {}, async base => {
      const signup = await api(base, "auth/register", { body: registration });
      assert.equal(signup.status, 503);
      assert.equal(signup.session, undefined);
    });
    await withApplication(database, {
      AUTH_MAIL_WEBHOOK_URL: `https://127.0.0.1:${webhook.address().port}/deliver`, AUTH_MAIL_WEBHOOK_SECRET: secret,
      NODE_EXTRA_CA_CERTS: cert, NODE_TLS_REJECT_UNAUTHORIZED: "1",
    }, async base => {
      const listing = await api(base, "auth/demo", { method: "GET" });
      const admin = listing.payload.accounts.find(account => account.role === "superadmin");
      const login = await api(base, "auth/login", { body: { email: admin.email, password: admin.password } });
      assert.equal(login.status, 200);
      assert.equal((await api(base, "administration/settings", { method: "PATCH", cookie: login.session, body: { emailFrom: sender } })).status, 200);

      const signup = await api(base, "auth/register", { body: registration });
      assert.equal(signup.status, 201);
      assert.equal(signup.payload.verificationRequired, true);
      assert.equal(signup.payload.demoLink, undefined);
      assert.equal(signup.session, undefined);
      const readDelivery = (index, template, pathname) => {
        const { to, from, link, template: actualTemplate } = deliveries[index];
        assert.deepEqual({ to, from, template: actualTemplate }, { to: registration.email, from: sender, template });
        const address = new URL(link);
        assert.equal(address.origin, universityOrigin);
        assert.equal(address.pathname, pathname);
        return Object.fromEntries(new URLSearchParams(address.hash.slice(1)));
      };
      const verification = readDelivery(0, "email-verification", "/account/verify");
      assert.equal((await api(base, "auth/verify-email/confirm", { body: verification })).status, 200);
      const recovery = await api(base, "auth/password-reset", { body: { email: registration.email } });
      assert.equal(recovery.status, 202);
      assert.equal(recovery.payload.demoLink, undefined);
      const reset = readDelivery(1, "password-reset", "/account/reset");
      const password = `Replacement-${randomUUID()}`;
      assert.equal((await api(base, "auth/password-reset/confirm", { body: { ...reset, password } })).status, 200);
      assert.equal((await api(base, "auth/login", { body: { email: registration.email, password } })).status, 200);
      assert.equal(deliveries.length, 2);
    });
  } finally {
    if (webhook?.listening) await new Promise(resolve => webhook.close(resolve));
    const target = await realpath(temporary);
    assert.equal(dirname(target), tempRoot);
    assert.ok(basename(target).startsWith("alderwick-mail-test-"));
    await rm(target, { recursive: true, force: true });
  }
});
