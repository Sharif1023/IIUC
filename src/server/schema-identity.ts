import { index, integer, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { users } from "./schema";

const time = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
export const accountStatuses = ["active", "suspended"] as const;
export const loginOutcomes = ["success", "invalid", "suspended", "mfa", "throttled", "verification"] as const;
export const credentialPurposes = ["password-reset", "email-verification"] as const;
export type AccountStatus = typeof accountStatuses[number];
export type LoginOutcome = typeof loginOutcomes[number];
export type CredentialPurpose = typeof credentialPurposes[number];

export const identityAccounts = pgTable("identity_accounts", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  status: text("status", { enum: accountStatuses }).notNull().default("active"),
  verifiedAt: time("verified_at"),
  mfaSecret: text("mfa_secret"),
  mfaCandidate: text("mfa_candidate"),
  mfaCandidateUntil: time("mfa_candidate_until"),
  mfaLastStep: integer("mfa_last_step"),
});

export const identityRoles = pgTable("identity_roles", {
  code: text("code").primaryKey(),
  name: text("name").notNull().unique(),
});

export const identityPermissions = pgTable("identity_permissions", {
  code: text("code").primaryKey(),
  name: text("name").notNull(),
});

export const identityUserRoles = pgTable("identity_user_roles", {
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  roleCode: text("role_code").notNull().references(() => identityRoles.code),
  assignedAt: time("assigned_at").notNull().defaultNow(),
  assignedBy: uuid("assigned_by").references(() => users.id, { onDelete: "set null" }),
}, table => [
  primaryKey({ columns: [table.userId, table.roleCode] }),
  index("ix_identity_user_roles_role").on(table.roleCode),
]);

export const identityRolePermissions = pgTable("identity_role_permissions", {
  roleCode: text("role_code").notNull().references(() => identityRoles.code, { onDelete: "cascade" }),
  permissionCode: text("permission_code").notNull().references(() => identityPermissions.code),
}, table => [primaryKey({ columns: [table.roleCode, table.permissionCode] })]);

export const credentialTokens = pgTable("credential_tokens", {
  digest: text("digest").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  purpose: text("purpose", { enum: credentialPurposes }).notNull(),
  expiresAt: time("expires_at").notNull(),
  createdAt: time("created_at").notNull().defaultNow(),
  consumedAt: time("consumed_at"),
}, table => [index("ix_credential_tokens_user").on(table.userId, table.purpose)]);

export const loginHistory = pgTable("login_history", {
  id: uuid("id").primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  outcome: text("outcome", { enum: loginOutcomes }).notNull(),
  occurredAt: time("occurred_at").notNull().defaultNow(),
}, table => [
  index("ix_login_history_at").on(table.occurredAt),
  index("ix_login_history_user").on(table.userId, table.occurredAt),
]);

