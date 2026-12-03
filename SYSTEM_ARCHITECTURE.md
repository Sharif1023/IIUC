# System architecture

Alderwick University is the fictional institution used in this integrated university website and ERP thesis. The public website, admissions workflow and role workspaces run as one modular Next.js application. A shared PostgreSQL schema supplies the published catalog, protected records and identity data.

## Runtime and boundaries

| Layer | Implementation | Responsibility |
| --- | --- | --- |
| Public presentation | Next.js App Router, React, TypeScript | Server-rendered directory and publication pages, bilingual navigation, program discovery and application entry |
| ERP presentation | Role-aware React workspace | Login, overview, profile, notifications, module directory and authorized editorial or admissions activities |
| HTTP interface | Same-origin JSON routes under `/api` | Parse input, authenticate sessions, enforce authorization, call the appropriate service and return a typed result or error |
| Domain services | `src/server` | Authentication, public content, CMS editing, admissions and search |
| Persistence | Drizzle ORM and versioned SQL migrations | Constraints, indexes and transactions shared by all routes |
| Storage | PostgreSQL through `pg`, or persistent PGlite for a single-process demonstration | Same PostgreSQL tables and queries with either driver |

Server components can read published content directly through the same service used by the public API. Browser components use the HTTP interface. Private mutations run exclusively on the server.

## Request paths

1. A CMS editor saves a publication. The CMS route verifies the super administrator, validates its identifiers and writes the item and audit event in one transaction. Published content is available to the directory and search on subsequent requests.
2. A visitor chooses a program and opens the application entry page. Registration creates an applicant and an opaque cookie-backed session. The selected program follows the applicant into the application editor.
3. The applicant saves or submits a record. Submission validates the program and statement, writes the application and generates notifications. Staff queues exclude private drafts.
4. An admissions administrator records a decision against a submitted record. The conditional update prevents a second reviewer from overwriting a final decision. The applicant can read the result and notification in their workspace.

## Design system

The public interface pairs pine green, ivory and muted gold with Lora display text, DM Sans interface text and Noto Sans Bengali. Fonts, icons and campus media ship with the application. Shared components provide the header, program links, search, language provider, dialogs and footer. The ERP shares typographic and color conventions across its sidebar, navigation, filters, forms, status indicators and tables. Narrow-screen navigation and wrapping grids support phones. Dialogs, buttons, labels, focus styles, status announcements and empty states are part of the interaction model.

## Deployment

Use Node.js 22.13 or higher and the npm lockfile. On first database access the initializer applies pending migrations in version order, then inserts missing seed publications by slug. Existing editorial changes survive restarts. An external PostgreSQL initialization transaction takes an advisory lock so several app processes can use the same external database. A single app process must own each embedded PGlite directory.

The environment example describes `DATABASE_URL`, `PGLITE_DATA_DIR`, `DEMO_ACCOUNTS`, initial administrator provisioning, origin and cookie settings. A PostgreSQL Compose service is included. For a deployed installation, provide an external database, HTTPS, the canonical public origin and a non-demo administrator. The public website requires a running Node server because it reads live data.

## Planned evolution

Add domains within the monolith only as their workflows are implemented. Each domain owns its server service, API routes, schema migration, role policy and UI. Use stable user and program identifiers when academic records, billing and the other domains join the database. The module inventory and roadmap describe those dependencies.

## Phase 2 public content contracts

| Record fields | Public use |
| --- | --- |
| `slug`, `kind`, `published`, `meta.section` | Stable publication route, template selection, visibility and section placement |
| `title`, `description`, `body` and `meta.titleBn`, `descriptionBn`, `bodyBn` | English copy and optional Bengali translations |
| `meta.sections`, `links`, `downloads`, `media` | Reusable content blocks, related links, local asset downloads and captioned video on publication pages |
| `meta.classification`, `date`, `attachment` | Publication categories, event dates, archival filtering and generated text downloads |
| `meta.facultySlug`, `department` and academic content metadata | Faculty and department relationships, profiles, course tables and program discovery |
| `program-details` companion records | Editable enrichment for older reference-stable program records |
| `meta.publicView`, `serviceView` | Specialized website views for public utilities, library, transport and recruitment |

Public lookups use the same publication state as search and the directories. Downloads serve published material or local approved assets. The generic publication template permits local or HTTPS related links and restricts downloads and video to their local media folders. Recruitment stores applications privately, and a retry preserves the first submission for a vacancy and email. Certificate verification returns the public award, issue date and status for a reference.

Generic structured publications use a `sections` array of heading, text, optional list and table blocks. Academic templates use a map from topic key to text in `sections` and course rows containing `term`, `code`, `title` and `credits` in `courses`. Both values are serialized JSON in the current editor.

The institutional information categories were informed by the [IIUC public website](https://www.iiuc.ac.bd/). The Alderwick identity, text, media and layouts serve the thesis demonstration.
