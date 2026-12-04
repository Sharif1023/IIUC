# Project status

**Integrated University Website and Enterprise Resource Planning System**

**Phase 4 implementation in progress · 4 December 2026**

The Phase 1–3 regression results below describe the tested baseline. Their separate comprehensive audit identified open scope and integration findings. Live institutional email remains a deployment check.

## Phase 4 progress

- Admission submission notifications now follow active accounts with the current review permission. The isolated identity suite verified both granting and revoking reviewer access.
- Academic catalog and timetable services support academic periods, courses, prerequisites, curriculum approvals, sections, classrooms and role-scoped timetables. Isolated checks covered timetable conflicts and legacy catalog preservation.
- Course registration and attendance have role-scoped API and portal code. An isolated attendance migration test verified that legacy daily marks and new session-level marks can coexist. A production-build test with disposable data verified instructor scope, two sessions on one day, approval, short-attendance alerts and a correction with recorded history. Student records, teaching resources and academic requests also have staged API and portal code.
- The additive migrations through version 12 are now available. An isolated embedded database upgrade preserved a signed-in applicant and draft, then exercised registration limits, course conflicts, teaching, student records and assessed-mark correction. An isolated standalone PostgreSQL upgrade preserved 276 catalog records and passed 21 regression checks.
- The automatic approval review rejected changing the shared startup migration path. Startup still applies migrations 1–8 and portal services check migration availability before exposing the new workflows. Applicant SMS verification awaits approval of a specific institutional destination. See the [Phase 4 checklist](IMPLEMENTATION_CHECKLIST.md#phase-4-core-university-erp).
- Phase 1–3 regression suites passed on the Phase 4 development build, including the crawl of 567 public URLs and 23 linked assets, the 105 page and viewport browser checks, and strict identity. Phase 4 schema and timetable tests and the baseline migration-guard test passed.

The repository started empty. The foundation uses Next.js, TypeScript, Node.js, PostgreSQL and Drizzle as a modular monolith. Alderwick University and its seed publications are editable demonstration material. Directory statistics count currently published records.

## Run locally

Use Node.js 22.13 or higher and run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open [the university homepage](http://localhost:3000), [the application entry](http://localhost:3000/apply), [the portal](http://localhost:3000/portal), or [the administration console](http://localhost:3000/administration). First access initializes the database and sample catalog. The default development server saves records in `.data/university`. Run a single Node server against this embedded directory.

The portal login page supplies labeled sample identities for all ten roles when demo mode is enabled. In an isolated demonstration, use different browser profiles or sign out between roles to follow an application from submission to review. Public account creation always grants the applicant role.

### External PostgreSQL

1. Configure a PostgreSQL database and a user with permission to apply the application schema migrations. The provided Compose service uses the database and user name `university` and a persistent volume.
2. To use Compose, set `POSTGRES_PASSWORD` in the shell environment or Compose's `.env`, then run `docker compose up -d db`. Set a matching `DATABASE_URL` for the Next.js server. Copy the relevant entries from `.env.example` into `.env.local` and URL-encode special characters in connection-string credentials.
3. For an exhibition instance, explicitly enable `DEMO_ACCOUNTS=true`. For an institutional installation, configure the first administrator using the bootstrap variables and an HTTPS public origin. See `.env.example` for cookie options and password requirements.
4. For a production build run `npm run build`, followed by `npm start`. The Node process must be able to reach PostgreSQL while serving live requests.

## Available journeys

| Start | End-to-end result |
| --- | --- |
| Homepage program finder | Filter the published catalog, read award details and carry the selected program into the applicant workspace |
| Online application | Register or sign in, save a draft, submit and view a decision |
| Administration | Review submitted applications, record one decision and notify the applicant |
| Super administrator | Create, edit, publish or withdraw a record and observe its visibility in the public directory and search |
| Any authenticated role | Open the role dashboard, edit the display name, search, see notifications and inspect planned modules |
| Public visitor | Explore the institutional sections, switch the public interface language, follow notices, use campus media and subscribe |
| Prospective student | Search the advanced program finder by award, level, department and delivery, then follow the selected program into the existing application |
| Researcher or library visitor | Browse journal and conference details, download conference material and filter the public library catalogue |
| Job applicant | Select an open sample vacancy and save a recruitment application through a separate public intake |
| Public service visitor | Filter the news, notices and events archives, consult transport times, verify a sample certificate and browse the campus map |
| Authorized administrator | Open live metrics, update branding, languages, navigation, homepage sections and settings, or inspect audit events and login history |
| Editorial team | Draft and preview rich-text content, submit it for review, approve and publish or schedule it. A new draft preserves the active public revision |
| Media manager | Upload optimized images and PDFs, add video links, reuse or replace an asset and archive unused files |
| Identity administrator | Provision accounts, assign roles, manage account status and permission grants, and review sign-in outcomes |

## Phase 3 foundation

- Additive migrations preserve original account IDs, sessions, publication slugs and application records. Institutional and academic relations reference the existing catalog. The ERP schema prepares enrollment, attendance, examinations, results, finance, staffing, library, inventory, hostel and transport data for later business workflows.
- The console uses persisted database metrics and server-enforced permission checks. The public settings response excludes internal mail and notification controls.
- Account protection includes password resets, configured email verification, account suspension, login history and optional authenticator MFA. Applicant workspace access follows current role assignments and applications remain scoped to their owner. Required verification pauses new registration when the server has no delivery method configured. See [.env.example](.env.example) for mail and authenticator settings.
- The editorial workflow retains revision authors, review decisions and publication history. Scheduled releases and expiries take effect on the first affected read. Managed files become publicly accessible through a published revision or an explicit public branding or homepage reference.
- Site administrators can create, reorder, edit, hide and delete custom homepage sections. Faculty, department, program and people pages render published CMS rich text. Migration 8 reconciles catalog-managed course details and curriculum links while preserving independently maintained records.

## Phase 2 content and publishing

The public website now provides dedicated academic, institutional, operational and publication routes. The database initializer adds Phase 2 publications by slug. Editorial changes to existing Phase 1 records survive the upgrade. Programs retain their original application identifiers and public URLs.

The Phase 3 CMS edits the same public records through content templates, structured metadata fields and a rich-text editor. Publication examples identify fictional records and describe gaps where verified institutional material would be required. See the [system architecture](SYSTEM_ARCHITECTURE.md) for metadata conventions.

## Verification

### Phase 3 release

- ESLint, TypeScript and the optimized Next.js production build passed.
- Twelve administration, CMS and media checks passed on the embedded PostgreSQL upgrade, a fresh standalone PostgreSQL 19 database and a standalone PostgreSQL 19 upgrade. All eight migrations applied. The standalone upgrade preserved the original student session. The study-plan regression also verified that stale catalog links were removed and independent records survived.
- Identity API and mobile Chromium checks passed for registration, verification, one-time reset, session revocation, applicant role reassignment, account provisioning and suspension, and authenticator challenges. The mobile checks used the embedded demo delivery adapter.
- A separate HTTPS test receiver accepted verification and reset requests and confirmed both resulting links worked. The test verified the configured sender, trusted public origin and bearer authentication. Live institutional provider acceptance and inbox delivery remain deployment checks.
- The standalone dashboard checks verified posted BDT credit and debit totals and excluded pending and non-BDT transactions.
- Five legacy smoke checks, four backend regression checks and four public test groups passed. The public crawler checked 566 page URLs and 23 linked assets.
- Chromium passed the public and portal audit over 105 page and viewport combinations. Two administration journeys verified access control, mobile navigation, settings changes, custom homepage section creation and deletion on the public site, editorial review, publishing and media.

### Phase 2 release

- ESLint, TypeScript and the optimized Next.js production build passed.
- All four public test groups passed. The route crawl verified 566 page URLs and 22 linked assets. Tests also checked archive pagination and downloads, certificate status and recruitment retries.
- Standalone PostgreSQL 19 passed the certificate and recruitment checks. All three migrations applied, and two identical recruitment submissions produced one stored application.
- Desktop and mobile Chromium covered navigation, academic search and program selection, archives, library catalogue, transport filters, recruitment, the campus map, newsletter, admissions video and the four-photo IQAC gallery.
- The migrated Phase 1 demonstration database retained existing application records after applying all three migrations.

### Phase 1 regression

- All five admissions and CMS smoke tests passed after the Phase 2 upgrade. They cover admission record ownership, concurrent review decisions, notifications, sessions, subscriptions and publication visibility.
- The original Phase 1 checks also passed on external PostgreSQL 19. Browser checks verified admissions and CMS workflows and mobile student portal navigation.

### Repeat the checks

- To repeat static checks use `npm run lint`, `npm run typecheck` and `npm run build`. For runtime tests, start a separate instance with a disposable `PGLITE_DATA_DIR` or separate PostgreSQL database and enable demo accounts. Set `ALLOW_DEMO_SMOKE=1` and `TEST_BASE_URL` to that instance, then run `npm run test:smoke`. The suite writes demonstration records.
- Run `npm run test:public` against a running app to verify published URLs and public services. With `ALLOW_DEMO_SMOKE=1`, it also writes a sample recruitment application.
- Run `npm run test:phase3`, `npm run test:browser`, and `node --test tests/administration-browser.mjs` with `ALLOW_DEMO_SMOKE=1`. For the backend checks, run `node --experimental-strip-types --test tests/backend-audit.mjs`.
- Use a separate embedded demo instance for strict identity tests. Set `DEMO_ACCOUNTS=true`, `AUTH_DEMO_DELIVERY=true`, `AUTH_REQUIRE_EMAIL_VERIFICATION=true` and a fresh `AUTH_MFA_KEY`. On the test runner set `ALLOW_PHASE3_IDENTITY_TESTS=1` and point `TEST_BASE_URL` at that server. Run `node --test tests/phase3-identity.mjs tests/phase3-identity-browser.mjs`.
- Run `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test tests/phase3-academic-projection.mjs` for the study-plan migration test. After building, set `ALLOW_PHASE3_MAIL_TESTS=1` and run `node --test tests/phase3-mail.mjs` for the HTTPS webhook test. The test uses a disposable database and loopback receiver. Set `QA_OPENSSL_PATH` if OpenSSL is outside your `PATH`.
- Run `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test tests/phase4-academic.mjs tests/phase4-learning-migration.mjs` for the staged Phase 4 schema and timetable tests. After building, set `ALLOW_PHASE4_ATTENDANCE_TESTS=1` and run `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test tests/phase4-attendance.mjs`. The attendance test creates its own disposable database. Set `ALLOW_PHASE4_LEARNING_GUARDS=1` and run `node --test tests/phase4-learning-guards.mjs` against an isolated baseline server to verify migration guards.
- After building, set `ALLOW_PHASE4_INTEGRATION_TESTS=1` and run `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test tests/phase4-integrated.mjs` for the isolated Phase 4 upgrade and workflow tests. Set `ALLOW_PHASE4_BROWSER_TESTS=1` for the mobile student and teaching portal checks.

## Scope and handover

Public content, program metadata, application decisions, display names, notification read states and subscriptions persist in the database. Public interface copy and the initial visual presentation are maintained in source. Editors can add translated body text. If a Bengali body is missing, the public detail page displays the English text. The ERP workspace currently uses English.

Phase 4 course registration, mark entry and released results have staged code. Institutional fee payment, HR, payroll and circulation remain planned work. Newsletter delivery, production identity integration and institutional data onboarding are deployment or integration work. The film and virtual tour use illustrative campus imagery.

The [checklist](IMPLEMENTATION_CHECKLIST.md), [architecture](SYSTEM_ARCHITECTURE.md), [sitemap](COMPLETE_SITEMAP.md), [module inventory](MODULE_SPECIFICATION.md), [database design](DATABASE_DESIGN.md), [role matrix](USER_ROLES_AND_PERMISSIONS.md) and [roadmap](DEVELOPMENT_ROADMAP.md) describe the implementation and later work.
