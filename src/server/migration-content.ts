export const contentMigration = {
  version: 5,
  statements: [
    `CREATE TABLE cms_revisions (
      content_id uuid NOT NULL REFERENCES content_items(id), number int NOT NULL CHECK (number > 0),
      title text NOT NULL, description text NOT NULL, body text NOT NULL, meta jsonb NOT NULL,
      rich_text jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(rich_text) = 'array'),
      seo jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(seo) = 'object'),
      author_id uuid REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (content_id, number)
    )`,
    `CREATE TABLE cms_workflows (
      content_id uuid PRIMARY KEY REFERENCES content_items(id),
      status text NOT NULL CHECK (status IN ('draft','review','approved','scheduled','published','archived')),
      current_revision int NOT NULL, active_revision int, reviewed_by uuid REFERENCES users(id),
      scheduled_at timestamptz, expires_at timestamptz, scheduled_expiry timestamptz,
      deleted_at timestamptz, updated_at timestamptz NOT NULL DEFAULT now(),
      FOREIGN KEY (content_id, current_revision) REFERENCES cms_revisions(content_id, number),
      FOREIGN KEY (content_id, active_revision) REFERENCES cms_revisions(content_id, number),
      CHECK (active_revision IS NOT NULL OR expires_at IS NULL),
      CHECK ((status = 'scheduled') = (scheduled_at IS NOT NULL)),
      CHECK (scheduled_expiry IS NULL OR scheduled_expiry > scheduled_at)
    )`,
    "CREATE INDEX cms_scheduled_due ON cms_workflows(status, scheduled_at)",
    "CREATE INDEX cms_expiring_due ON cms_workflows(expires_at)",
    `CREATE TABLE cms_transitions (
      id uuid PRIMARY KEY, content_id uuid NOT NULL REFERENCES content_items(id), revision int NOT NULL,
      previous_status text NOT NULL CHECK (previous_status IN ('draft','review','approved','scheduled','published','archived')),
      status text NOT NULL CHECK (status IN ('draft','review','approved','scheduled','published','archived')),
      action text NOT NULL, note text NOT NULL, actor_id uuid REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(),
      FOREIGN KEY (content_id, revision) REFERENCES cms_revisions(content_id, number)
    )`,
    "CREATE INDEX cms_transition_timeline ON cms_transitions(content_id, created_at)",
    `CREATE TABLE cms_media (
      id uuid PRIMARY KEY, filename text NOT NULL, type text NOT NULL CHECK (type IN ('image','document','video')),
      mime_type text NOT NULL, size int NOT NULL CHECK (size >= 0), alt text NOT NULL, category text NOT NULL,
      data bytea, video_url text, created_by uuid NOT NULL REFERENCES users(id),
      created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), deleted boolean NOT NULL DEFAULT false,
      CHECK ((type = 'video' AND data IS NULL AND size = 0 AND video_url IS NOT NULL) OR
             (type <> 'video' AND video_url IS NULL AND data IS NOT NULL AND size = octet_length(data)))
    )`,
    "CREATE INDEX cms_media_category ON cms_media(deleted, type, category)",
    `CREATE TABLE cms_revision_media (
      content_id uuid NOT NULL, revision int NOT NULL, media_id uuid NOT NULL REFERENCES cms_media(id),
      PRIMARY KEY (content_id, revision, media_id),
      FOREIGN KEY (content_id, revision) REFERENCES cms_revisions(content_id, number)
    )`,
    "CREATE INDEX cms_media_usage ON cms_revision_media(media_id)",
    `INSERT INTO cms_revisions(content_id, number, title, description, body, meta)
      SELECT id, 1, title, description, body, meta FROM content_items`,
    `INSERT INTO cms_workflows(content_id,status,current_revision,active_revision)
      SELECT id, CASE WHEN published THEN 'published' ELSE 'draft' END, 1,
             CASE WHEN published THEN 1 ELSE NULL END FROM content_items`,
  ],
};

