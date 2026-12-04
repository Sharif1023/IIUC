# Database design

The core tables live in `src/server/schema.ts`. Phase 3 adds `schema-identity.ts`, `schema-content.ts` and `schema-institution.ts`, with ordered additive migrations assembled by `db.ts`. Deployment and local demonstration use the same PostgreSQL schema.

## Implemented relations

| Table | Primary key | Important fields and constraints |
| --- | --- | --- |
| `users` | UUID | Unique normalized email, name, salted password hash, checked role, demo flag and creation time |
| `sessions` | Token digest | User foreign key with cascading delete and indexed expiry. The browser stores the opaque token |
| `content_items` | UUID | Globally unique slug, kind, title, description, body, JSON metadata and publication flag. Catalog lookup index covers publication and kind |
| `applications` | UUID | Applicant foreign key, program slug foreign key, statement, constrained status and timestamps. Unique applicant/program pair. Queue index covers status and update time |
| `notifications` | UUID | Recipient user, title, body, read flag and creation time. Recipient/time index supports the inbox |
| `newsletter_subscribers` | Email | Unique normalized address and subscription creation time |
| `audit_events` | UUID | Actor user, action, resource UUID and creation time. Action identifies the resource type |
| `login_attempts` | Bucket and window | Digest of normalized identifier, time window and attempt counter |
| `recruitment_applications` | UUID | Vacancy slug foreign key, applicant name, normalized email, statement and timestamp. A unique vacancy/email pair keeps retries idempotent |
| `public_certificates` | Public reference | Award, date, valid/revoked status and demonstration flag |
| `schema_migrations` | Integer version | Application time of each completed migration |

## Relationships and ownership

- One user can have many sessions, applications, notifications and audit events. Each application resolves to a published program at submission. Program slugs remain stable because application records reference them.
- A program is a content item of kind `program`. Its metadata stores faculty, level, duration and award. Publication metadata also holds the public section, category, optional image, date, Bengali title and description. Editors can add `bodyBn` for long-form translations. Metadata is validated server-side.
- Public queries select published content. The CMS can retrieve drafts. Applicants can access their own records, while admissions reviewers can access submissions and decisions. Notifications are selected by the signed-in recipient.
- The server creates UUIDs, normalizes email addresses and generates timestamps. Database uniqueness and checked values complement request validation. Published identifiers persist across text edits and withdrawals.
- Recruitment submissions have no public read endpoint. Certificate references resolve independently of student accounts and expose only the current status, award and issue date.

## Transactional transitions

| Starting state | Action | Ending state | Actor |
| --- | --- | --- | --- |
| New | Save or submit a selected program | Draft or submitted | Applicant |
| Draft | Edit fields or submit | Draft or submitted | Owning applicant |
| Submitted | Record final decision | Approved or declined | Administrator or super administrator |

The application change, audit entry and associated notifications commit together. Draft updates lock the owned row. Decisions update a record only while its status is submitted. The subscriber address key makes repeated subscriptions idempotent. Existing publications are preserved when seed data is reloaded.

## Phase 3 relations

| Domain | Model and source of truth |
| --- | --- |
| Identity | Account state, roles, permissions, user and role grants, login history and one-use credential tokens reference the original users and sessions |
| Institution | Campuses, faculties, departments, divisions, leadership and staff or faculty profiles use stable keys. Employee and student rows use the same user identity |
| Academic | Programs point to their catalog records. Courses use unique codes. Curricula, course membership, terms, calendar events, class sections and schedules use foreign keys |
| Publication | Editorial revisions and transitions attach to a stable content item. The live content row reflects the active released revision. Reversible archival keeps references valid |
| Media | Optimized bytes and links persist in the media library. Revision-to-media references control reuse and public visibility |
| Configuration | University and website settings, nested navigation entries and ordered homepage sections persist independently of private identity settings |
| ERP foundations | Existing admissions and notifications share the user and catalog records. New linked tables provide enrollment, attendance, exams and results, fees and scholarships, financial transactions, payroll, library circulation, inventory, hostel, transport, research participation and approvals |

Migration 8 tracks catalog ownership of projected courses, curricula and curriculum links. Republishing a study plan refreshes its managed course details and membership. Independent records retain their values. Removing a managed link preserves the master course and any records that reference it.

## Staged Phase 4 relations

The startup migration chain currently ends at version 8. Migration 9 extends the catalog, semesters and sections with academic periods, batches, prerequisites and classrooms. Migration 10 links admissions cases and private documents to existing applications and adds program, batch, semester and admission references to students. Migration 11 adds session-level attendance and history while retaining the legacy attendance table and its primary key. Migration 12 reuses `students`, `enrollments` and `administrative_approvals` for profiles, official records, grades and support requests. The additive upgrade to version 12 passed on isolated embedded and standalone PostgreSQL databases.

## Later operational workflows

| Domain | Workflow scope | Dependency |
| --- | --- | --- |
| Academic structure | Faculties, departments, programs, curriculum versions, courses, terms | Stable program mapping and ownership |
| Enrollment | Student profiles, cohorts, course offerings, registrations | Accepted application handover and approved catalog |
| Teaching and exams | Instructor allocations, classes, attendance, assessments, marks, result releases | Enrollment and academic term |
| Finance | Fee rules, invoices, line items, receipts, journal entries | Student accounts and program/term identity |
| Workforce | Employee profiles, appointments, leave requests, payroll periods | Verified staff identity and cost centers |
| Operations | Library items, copies, borrowers, loans, rooms, service requests | User identity and unit ownership |

Later workflows will build on the Phase 3 foundation tables. Add further migrations as needed after approving workflow, retention and ownership rules. Database backup, institutional data migration and recovery tests are deployment activities.
