# Implementation checklist

## Phase 4 core university ERP

- [ ] Complete admission sessions, applications with private documents, review, selection, offers and repeat-safe activation of the same account as a student.
- [ ] Integrate and verify student records, search, import, export, official records and status changes.
- [ ] Integrate and verify the academic catalog, curricula, sections, registration windows and timetables with scheduling conflict checks.
- [ ] Integrate and verify course registration, add/drop, attendance, correction history and notifications.
- [ ] Complete and exercise applicant, student, teacher, department head, dean and registrar workflows.
- [ ] Verify academic approvals, configured workflow email, database upgrades and the applicant-to-attendance lifecycle.
- [ ] Approve an institutional SMS destination and verify applicant phone verification with that provider.
- [x] Verify admissions notifications follow current review permissions after role reassignment.
- [x] Verify academic calendar and timetable storage and room, teacher and student conflict checks on isolated data.
- [x] Verify instructor-scoped attendance, alerts, approval and correction history on an isolated production-build test instance.
- [x] Verify that the Phase 4 API checks access and reports pending migrations on the current baseline.
- [x] Verify the additive version 8 to 12 upgrade on isolated embedded and standalone PostgreSQL databases.
- [x] Verify account reuse, registration limits and conflicts, assignments, assessment release and academic corrections on an isolated upgraded database.

## Phase 3 database, authentication, CMS and administration

- [x] Verify all eight migrations on embedded and standalone PostgreSQL, including study-plan reconciliation and preservation of existing sessions.
- [x] Verify registration, email verification, password reset, session revocation, account status, login history and optional authenticator MFA. Exercise verification and recovery through an isolated HTTPS webhook.
- [x] Verify permission grants, assignment changes, protected resources and ownership checks, including applicant workspace access after reassignment.
- [x] Verify live dashboard totals, scoped admissions and finance, audit activity, notifications and quick actions in the administration console.
- [x] Verify custom homepage section creation, editing, reordering, hiding and deletion, and rich-text rendering on dedicated academic pages.
- [x] Verify rich text, draft review, approval, scheduling, expiry, previews, change history, attribution and atomic bulk actions.
- [x] Verify validated image and PDF uploads, image optimization, alt text, categories, preview, replacement, reuse and linked-asset protections. Support external video links.
- [x] Verify branding, languages, contact, navigation, footer, homepage, email and notification settings, user management, permissions and audit logs.
- [x] Verify public settings and publication visibility exclude private data. Rerun public, portal, admissions and administration regression suites on the corrected production build.

### Phase 3 deployment verification

- [ ] Verify actual provider acceptance and inbox arrival for account verification and password-reset email after institutional mail is configured.

## Phase 2 public website

| Brief module | Implementation |
| --- | --- |
| 1. About the university | About, leadership, collaboration and gallery sections with separate governance, institutional recognition and visitor pages |
| 2. Administration | University structure and published division, office and contact pages |
| 3. Faculties | Data-driven faculty profiles with dean, departments, research, activities, facilities and related publications |
| 4. Departments | Department profiles and reusable topic routes for teaching, curriculum, outcomes, schedules, research, student life and contact |
| 5. Faculty and staff directory | Search and department filters, individual profile pages and research-identifier fields |
| 6. Academic programs | Eight program paths, advanced finder, detailed program and curriculum pages, and apply links |
| 7. Admissions | Public information and documents with the existing live applicant portal entry |
| 8. Research and publication | Database-driven research pages, journal and conference details, and poster download |
| 9. IQAC | Quality assurance guidance, people, review activities, survey examples, documents and gallery |
| 10. Central library | Library pages, public OPAC search, publication entries, derived catalogue statistics and downloads |
| 11. Campus life | Campus, welfare, activities, accessibility, residences, transport and alumni pages |
| 12. News, notices and events | Dedicated category, archive and detail routes with search, date and year filters, pagination and attachments |
| 13. Career and recruitment | Vacancies, application guidance, database-backed submissions and repeat-request handling |
| 14. Transport | Route and stop pages, schedules searchable by audience and day, notices and downloadable timetable |
| 15. Public services | Certificate verification, office and contact pages, interactive campus map, media, newsletter, sitemap and website policies |

### Phase 2 checks

- [x] Existing homepage, program URLs, admissions application and ERP entry retained.
- [x] Content added through the shared publishing data and rendered by reusable templates.
- [x] ESLint, TypeScript and production build passed.
- [x] All four public test groups passed, including the crawl of 566 page URLs and 22 assets.
- [x] Desktop and mobile Chromium verified public navigation and core service workflows, including the IQAC gallery.
- [x] Phase 1 data survived the migration and all five admissions and CMS regression tests passed.
- [x] Standalone PostgreSQL 19 passed all migrations and the certificate and recruitment checks.

## Phase 1 foundation

### System, identity and presentation

- [x] One modular monolith with a public area and ten role workspaces.
- [x] Shared backend services, JSON endpoints, PostgreSQL persistence, ORM schema and versioned migrations.
- [x] Server-derived role, authenticated sessions, scoped reads and protected workflow mutations.
- [x] English and Bengali public navigation, local typefaces and persisted language preference.
- [x] Shared typography, colors, spacing, responsive grids, cards, buttons and icons.
- [x] Forms, filters, tables, dropdowns, modals, breadcrumbs, alerts, notification surfaces, sidebar navigation and role-based dashboard layouts.
- [x] Loading, empty and recoverable error states for asynchronous interactions.
- [x] Utility navigation, original university identity, sticky header, mega menus, global search, online application button and student/faculty/staff entry points.

### Homepage coverage

| Brief items | Implemented surface |
| --- | --- |
| 1–3. Utility navigation, main header, hero image slider | Role entry links, language control, desktop/mobile navigation and three manually selectable slides |
| 4–6. Introduction, notice ticker, important announcements | Hero introduction, rotating notice strip with pause and manual controls, and linked announcement list |
| 7–9. Admission advertisement, application CTA, program finder | Published intake, application entry and study-level/keyword filters |
| 10–12. Statistics, university profile, reasons to choose | Counts calculated from published directory items, university introduction and learning approach |
| 13–14. Faculties/departments and programs | Faculty and department profiles, searchable program catalog and program detail pages |
| 15–18. Innovation, centers, journals, conferences | Research features and distinct published center, journal and conference entries |
| 19–21. Achievements, facilities, student life | Linked design showcase, campus features and student community directory |
| 22–24. Leadership, Vice-Chancellor, international collaboration | Governance directory, editable sample message and sample collaboration feature |
| 25–27. News, upcoming events, featured events | Linked stories, dated event list and featured event indicator |
| 28–30. Photo gallery, video gallery, virtual tour | Photo viewer, locally served film with captions and interactive tour stops |
| 31–33. Student voices, alumni, social integration | Identified fictional reflection, alumni highlights and share actions |
| 34–36. Newsletter, admissions CTA, complete footer | Persisted subscription, online application entry and public/portal navigation |

### ERP foundation

- [x] Login and role-aware dashboard with shared profile, notification center and authorized search.
- [x] Applicant account creation, own draft editing, program validation, submission and status.
- [x] Administrative queue, filtering and final approval/decline transition with audit and notifications.
- [x] Super administrator CMS with editable content, publication state and public visibility.
- [x] Shared data table, filter, form, confirmation/approval and information card components.
- [x] Dedicated workspaces and explicit planned-module inventory for academic, examination, financial, HR, library and operational roles.

### Documentation and checks

- [x] Status, architecture, sitemap, module specification, data design, permissions, roadmap and this checklist are included in the repository.
- [x] Reproducible installation through the npm lockfile. Embedded and external PostgreSQL configuration documented.
- [x] Reproducible role-isolation and workflow smoke suite. The status document records verification results and run instructions.
- [x] Lint, TypeScript, production build, public route checks, and desktop and mobile browser checks passed.

Later specialist ERP modules are listed in the [development roadmap](DEVELOPMENT_ROADMAP.md).
