import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { eq, sql } from "drizzle-orm";
import { drizzle as embeddedDrizzle } from "drizzle-orm/pglite";
import { drizzle as postgresDrizzle } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { Pool } from "pg";
import { publicSeed } from "@/content/public-seed";
import { phase2Academics } from "@/content/phase2-academics";
import { phase2Information } from "@/content/phase2-information";
import { phase2Public } from "@/content/phase2-public";
import { phase2Services } from "@/content/phase2-services";
import * as schema from "./schema";
import * as identity from "./schema-identity";
import * as editorial from "./schema-content";
import * as institution from "./schema-institution";
import { migrations } from "./migrations";
import { curriculumProjectionMigration, homepageCopyMigration, institutionMigration } from "./migration-institution";
import { identityMigration } from "./migration-identity";
import { contentMigration } from "./migration-content";
import { hashPassword } from "./password";

const fullSchema = {...schema,...identity,...editorial,...institution};
type Database = PgDatabase<PgQueryResultHKT, typeof fullSchema>;
type Shared = typeof globalThis & { universityDb?: Promise<Database> };
const shared = globalThis as Shared;

export function demoEnabled() {
  return process.env.DEMO_ACCOUNTS === "true" || (
    process.env.DEMO_ACCOUNTS === undefined && !process.env.DATABASE_URL && process.env.NODE_ENV !== "production"
  );
}
export function demoAccounts() {
  if (!demoEnabled()) return [];
  const labels: Record<schema.Role,string> = {
    applicant:"Applicant",student:"Student",teacher:"Teacher",department:"Department",
    admin:"Admissions Administrator",exam:"Examinations",finance:"Finance",hr:"Human Resources",
    library:"Library",superadmin:"Super Administrator",
  };
  return schema.roles.map(role => ({
    role, name: `Demo ${labels[role]}`, email: `${role}@demo.example.test`, password: "University-Demo-01",
  }));
}

async function connect(): Promise<{ db: Database; close: () => Promise<void> }> {
  if (process.env.DATABASE_URL) {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 8, connectionTimeoutMillis: 5000 });
    return { db: postgresDrizzle(pool, { schema:fullSchema }), close: () => pool.end() };
  }
  const directory = path.resolve(process.env.PGLITE_DATA_DIR || ".data/university");
  await mkdir(directory, {recursive: true});
  const client = await PGlite.create(directory);
  return { db: embeddedDrizzle(client, { schema:fullSchema }), close: () => client.close() };
}

async function initialize(): Promise<Database> {
  const { db, close } = await connect();
  try {
    await bootstrap(db);
    return db;
  } catch (error) {
    await close().catch(() => undefined);
    throw error;
  }
}

async function bootstrap(db: Database) {
  await db.transaction(async tx => {
    // Multiple application instances can initialize the same external PostgreSQL database.
    if (process.env.DATABASE_URL) await tx.execute(sql`SELECT pg_advisory_xact_lock(731912806)`);
    await tx.execute(sql`CREATE TABLE IF NOT EXISTS schema_migrations (version int PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
    const versions = await tx.select({version: sql<number>`version`}).from(sql`schema_migrations`);
    for (const migration of [...migrations,identityMigration,contentMigration,institutionMigration,homepageCopyMigration,curriculumProjectionMigration]) {
      if (versions.some(row => row.version === migration.version)) continue;
      for (const statement of migration.statements) await tx.execute(sql.raw(statement));
      await tx.execute(sql`INSERT INTO schema_migrations(version) VALUES (${migration.version})`);
    }
    const publications = [...publicSeed, ...phase2Information, ...phase2Academics, ...phase2Services, ...phase2Public];
    await tx.insert(schema.content).values(publications.map(item => ({...item, id: randomUUID(), published: true})))
      .onConflictDoNothing({target: schema.content.slug});
    const accounts = demoAccounts();
    if (accounts.length) {
      const hash = await hashPassword(accounts[0].password);
      for (const account of accounts) {
        const [created] = await tx.insert(schema.users).values({
          id: randomUUID(), name: account.name, role: account.role, email: account.email, passwordHash: hash, demo: true,
        }).onConflictDoNothing().returning({id:schema.users.id});
        if (created) await tx.insert(schema.notifications).values({
          id:randomUUID(),userId:created.id,title:"Welcome to your demo workspace",
          body:"This shared demonstration account lets you explore the tools available to this role. Use sample information here.",
        });
      }
    }
    const bootstrapEmail = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
    const bootstrapPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;
    if (bootstrapEmail || bootstrapPassword) {
      if (!bootstrapEmail || !bootstrapPassword || bootstrapPassword.length < 12 || bootstrapPassword.length > 128 ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(bootstrapEmail) || bootstrapEmail.endsWith("@demo.example.test")) {
        throw Error("Set both bootstrap administrator credentials with a valid email and a 12–128 character password.");
      }
      const [existing] = await tx.select({role:schema.users.role}).from(schema.users).where(eq(schema.users.email,bootstrapEmail));
      if (existing && existing.role !== "superadmin") throw Error("The bootstrap email is already assigned to a different role.");
      if (!existing) await tx.insert(schema.users).values({id:randomUUID(), email:bootstrapEmail, name:"Site Administrator",
        passwordHash:await hashPassword(bootstrapPassword), role:"superadmin"});
    }
    await tx.execute(sql`INSERT INTO students(user_id) SELECT u.id FROM users u WHERE u.role='student'
      AND (NOT EXISTS(SELECT 1 FROM identity_accounts a WHERE a.user_id=u.id)
        OR EXISTS(SELECT 1 FROM identity_user_roles r WHERE r.user_id=u.id AND r.role_code='student'))
      ON CONFLICT DO NOTHING`);
    await tx.execute(sql`INSERT INTO employees(user_id) SELECT id FROM users
      WHERE role IN ('teacher','department','admin','exam','finance','hr','library','superadmin') ON CONFLICT DO NOTHING`);
  });
}

export function database() {
  shared.universityDb ??= initialize().catch((error: unknown) => {
    delete shared.universityDb;
    throw error;
  });
  return shared.universityDb;
}

