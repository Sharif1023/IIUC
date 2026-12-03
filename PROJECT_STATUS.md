# Project status

**Integrated University Website and Enterprise Resource Planning System**

**Phase 3 follow-up verification in progress · 4 December 2026**

The Phase 1 and Phase 2 demo release results below describe the earlier baseline. Their separate comprehensive audit remains open.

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
- Account protection includes password resets, configured email verification, account suspension, login history and optional authenticator MFA. An HTTPS mail adapter and an encryption key are deployment settings. See `.env.example`.
- The editorial workflow retains revision authors, review decisions and publication history. Scheduled releases and expiries take effect on the first affected read. Managed files become publicly accessible through a published revision or an explicit public branding or homepage reference.

## Phase 2 content and publishing

The public website now provides dedicated academic, institutional, operational and publication routes. The database initializer adds Phase 2 publications by slug. Editorial changes to existing Phase 1 records survive the upgrade. Programs retain their original application identifiers and public URLs.

The Phase 3 CMS edits the same public records through content templates, structured metadata fields and a rich-text editor. Publication examples identify fictional records and describe gaps where verified institutional material would be required. See the [system architecture](SYSTEM_ARCHITECTURE.md) for metadata conventions.

## Verification

### Phase 3 release

The results below record the previous release build. A follow-up review found gaps in homepage section creation and deletion, applicant role changes, rich formatting on academic pages and normalized study-plan updates. The release checks are being repeated against the fixes. Live institutional email remains a deployment check.

- ESLint, TypeScript and the optimized Next.js production build passed.
- Ten administration, CMS and media checks passed on the embedded PostgreSQL upgrade, a fresh standalone PostgreSQL 19 database and a standalone PostgreSQL 19 upgrade from Phase 2. All seven migrations applied. The upgrade preserved prior IDs, a legacy session and password, published and draft visibility, newsletter subscribers and certificates.
- Four strict identity API checks passed for verification, one-time reset and session revocation, account provisioning and suspension, and the authenticator challenge and replay. Chromium verified registration, email confirmation and password reset at a 390 px mobile viewport. Tests used an isolated demo delivery adapter. Institutional email delivery requires the HTTPS mail configuration and a deployment check.
- Five legacy smoke checks, four backend regression checks and four public test groups passed. The public crawler checked 566 page URLs and 23 linked assets.
- Chromium passed the public and portal audit over 105 page and viewport combinations. Two administration journeys verified access control, mobile navigation, settings updates on the public site, editorial review, publishing and media.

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

## Scope and handover

Public content, program metadata, application decisions, display names, notification read states and subscriptions persist in the database. Public interface copy and the initial visual presentation are maintained in source. Editors can add translated body text. If a Bengali body is missing, the public detail page displays the English text. The ERP workspace currently uses English.

Student registration for classes, mark entry, result publication, fee payment, HR, payroll and circulation are planned specialist modules. Newsletter delivery, production identity integration and real institutional data onboarding are future integrations. The film and virtual tour use illustrative campus imagery.

The [checklist](IMPLEMENTATION_CHECKLIST.md), [architecture](SYSTEM_ARCHITECTURE.md), [sitemap](COMPLETE_SITEMAP.md), [module inventory](MODULE_SPECIFICATION.md), [database design](DATABASE_DESIGN.md), [role matrix](USER_ROLES_AND_PERMISSIONS.md) and [roadmap](DEVELOPMENT_ROADMAP.md) describe the implementation and later work.
