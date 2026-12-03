import { permissionDefinitions, roleDefinitions } from "./identity-policy";

const value = (input: string) => "'" + input.replaceAll("'", "''") + "'";

export const identityMigration = {
  version: 4,
  statements: [
    "CREATE TABLE identity_accounts (" +
      "user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, " +
      "status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended')), " +
      "verified_at timestamptz, mfa_secret text, mfa_candidate text, mfa_candidate_until timestamptz, " +
      "mfa_last_step integer CHECK (mfa_last_step >= 0), " +
      "CHECK ((mfa_candidate IS NULL) = (mfa_candidate_until IS NULL)))",
    "CREATE TABLE identity_roles (code text PRIMARY KEY, name text NOT NULL UNIQUE)",
    "CREATE TABLE identity_permissions (code text PRIMARY KEY, name text NOT NULL)",
    "CREATE TABLE identity_user_roles (" +
      "user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, " +
      "role_code text NOT NULL REFERENCES identity_roles(code), " +
      "assigned_at timestamptz NOT NULL DEFAULT now(), assigned_by uuid REFERENCES users(id) ON DELETE SET NULL, " +
      "PRIMARY KEY(user_id,role_code))",
    "CREATE INDEX ix_identity_user_roles_role ON identity_user_roles(role_code)",
    "CREATE TABLE identity_role_permissions (" +
      "role_code text NOT NULL REFERENCES identity_roles(code) ON DELETE CASCADE, " +
      "permission_code text NOT NULL REFERENCES identity_permissions(code), PRIMARY KEY(role_code,permission_code))",
    "CREATE TABLE credential_tokens (" +
      "digest text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, " +
      "purpose text NOT NULL CHECK (purpose IN ('password-reset','email-verification')), " +
      "expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), consumed_at timestamptz, " +
      "CHECK (expires_at > created_at))",
    "CREATE INDEX ix_credential_tokens_user ON credential_tokens(user_id,purpose)",
    "CREATE TABLE login_history (id uuid PRIMARY KEY, user_id uuid REFERENCES users(id) ON DELETE SET NULL, " +
      "outcome text NOT NULL CHECK (outcome IN ('success','invalid','suspended','mfa','throttled','verification')), " +
      "occurred_at timestamptz NOT NULL DEFAULT now())",
    "CREATE INDEX ix_login_history_at ON login_history(occurred_at)",
    "CREATE INDEX ix_login_history_user ON login_history(user_id,occurred_at)",
    "INSERT INTO identity_roles (code,name) VALUES " +
      roleDefinitions.map(role => "(" + value(role.code) + "," + value(role.name) + ")").join(","),
    "INSERT INTO identity_permissions (code,name) VALUES " +
      Object.entries(permissionDefinitions).map(([code, name]) => "(" + value(code) + "," + value(name) + ")").join(","),
    "INSERT INTO identity_role_permissions (role_code,permission_code) VALUES " +
      roleDefinitions.flatMap(role => role.permissions.map(permission => "(" + value(role.code) + "," + value(permission) + ")")).join(","),
  ],
};
