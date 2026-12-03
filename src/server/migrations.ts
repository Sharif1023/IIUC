// Add a numbered migration for each subsequent schema change.
export const migrations = [{
  version: 1,
  statements: [
    `CREATE TABLE users (id uuid PRIMARY KEY, name text NOT NULL, email text NOT NULL UNIQUE,
      password_hash text NOT NULL, role text NOT NULL CHECK (role IN
      ('applicant','student','teacher','department','admin','exam','finance','hr','library','superadmin')),
      demo boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now())`,
    `CREATE TABLE sessions (digest text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id)
      ON DELETE CASCADE, expires_at timestamptz NOT NULL)`,
    "CREATE INDEX sessions_expiry ON sessions(expires_at)",
    `CREATE TABLE content_items (id uuid PRIMARY KEY, slug text NOT NULL UNIQUE,
      kind text NOT NULL, title text NOT NULL, description text NOT NULL, body text NOT NULL,
      meta jsonb NOT NULL, published boolean NOT NULL DEFAULT false)`,
    "CREATE INDEX content_catalog ON content_items(published,kind)",
    `CREATE TABLE applications (id uuid PRIMARY KEY, applicant_id uuid NOT NULL REFERENCES users(id),
      program_slug text NOT NULL REFERENCES content_items(slug), statement text NOT NULL,
      status text NOT NULL CHECK (status IN ('draft','submitted','approved','declined')),
      created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (applicant_id,program_slug))`,
    "CREATE INDEX applications_queue ON applications(status,updated_at)",
    `CREATE TABLE notifications (id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id)
      ON DELETE CASCADE, title text NOT NULL, body text NOT NULL, read boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now())`,
    "CREATE INDEX user_notifications ON notifications(user_id,created_at)",
    "CREATE TABLE newsletter_subscribers (email text PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now())",
    `CREATE TABLE audit_events (id uuid PRIMARY KEY, actor_id uuid NOT NULL REFERENCES users(id),
      action text NOT NULL, resource_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now())`,
    "CREATE TABLE login_attempts (bucket text NOT NULL, window_id int NOT NULL, count int NOT NULL, PRIMARY KEY(bucket,window_id))",
  ],
}, {
  version: 2,
  statements: [
    `CREATE TABLE recruitment_applications (
      id uuid PRIMARY KEY, vacancy_slug text NOT NULL REFERENCES content_items(slug),
      applicant_name text NOT NULL, email text NOT NULL, statement text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(), UNIQUE (vacancy_slug, email)
    )`,
  ],
}, {
  version: 3,
  statements: [
    `CREATE TABLE public_certificates (
      reference text PRIMARY KEY, award text NOT NULL, issued_on text NOT NULL,
      status text NOT NULL CHECK (status IN ('valid','revoked')), demo boolean NOT NULL DEFAULT false
    )`,
    `INSERT INTO public_certificates (reference, award, issued_on, status, demo) VALUES
      ('AU-DEMO-8M7K2XJ4','Sample Certificate of Academic Participation','2026-11-20','valid',true),
      ('AU-DEMO-2QC9V6N3','Sample Certificate of Academic Participation','2026-10-28','revoked',true)`,
  ],
}];
