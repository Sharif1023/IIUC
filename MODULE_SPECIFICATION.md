# Module specification

## Operational in Phase 1

| Module | Input and output | Ownership and behavior |
| --- | --- | --- |
| Public catalog | Published stories, programs, notices and events become index and detail pages | Section and slug determine the canonical route. Faculty, level and text filters refine discovery |
| Search and language | Query and interface language produce content matches | Database-backed search reads published titles, summaries, body and metadata. The public language choice persists in the browser |
| Campus media | Locally packaged images, film, captions and a guided image sequence | The browser supplies video controls. A visitor can move between tour stops |
| Subscription | Valid email creates or retains one subscriber record | The public form reports success or a recoverable error. Campaign delivery is a later integration |
| Identity and profile | Email/password creates or resumes a session. A name edit updates the account | All role clients share the same session, authentication API and server-side identity |
| Application intake | Selected program and statement produce a draft or submission | Applicant owns the record. A draft is revisable. Submission freezes applicant edits and notifies reviewers |
| Admissions review | Submitted application and decision produce a terminal status | Administrators can approve or decline a submission. The decision and notification commit together |
| Notifications | Workflow actions generate recipient-specific records | Recipients can mark their own items read |
| CMS | Structured content, metadata and publication state produce a public or private item | Super administrators create, edit, publish and withdraw. Slugs and kinds remain stable |
| Workspace foundation | Role and current data determine dashboard cards, sidebar, search destinations and available tables | All ten roles get meaningful shared features. The module directory identifies their future specialist functions |

## Planned functional inventory

| Area | Primary modules | First business process | Dependencies |
| --- | --- | --- | --- |
| Applicant | Intake configuration, document review, interviews, offers and acceptance | Turn a reviewed application into an accepted offer | Intake rules, document policy and reviewer assignments |
| Student | Enrollment, registration, timetable, attendance, academic record and service requests | Enroll and register a student against an approved catalog | Offers, stable student identity, terms and courses |
| Teacher | Teaching assignments, rosters, attendance, materials and assessment entry | Record attendance against an assigned class | Course offerings, allocations and student rosters |
| Department/faculty | Catalog governance, curriculum versions, course offerings, workload and approvals | Approve a curriculum version and allocate instructors | Faculty structures and academic calendar |
| Administration | Central records, certificates, requests, approvals and reporting | Route a student request to an accountable office | Identity, record identifiers and workflow ownership |
| Examination | Exam registration, scheduling, room allocation, marks, moderation and release | Publish a result with a traceable review history | Registrations, approved assessments and grading rules |
| Finance/accounts | Fee rules, billing, receipts, settlement, ledger, reconciliation and budgets | Issue and reconcile a student invoice | Enrollment identity, accounting policy and payment provider |
| HR/employee | Employee master, appointments, leave, attendance, payroll and self-service | Approve a leave request against an entitlement | Staff identity, reporting lines and HR policy |
| Library/operations | Catalog, circulation, holds, fines, rooms, assets, transport and service desk | Lend and return a library copy to an eligible borrower | Catalog records and borrower identity |
| Central administration/CMS | User provisioning, permission governance, content revision, media library, audit reports and integration settings | Provision a named staff account with reviewed access | Approved identity lifecycle and administrative policy |

Future modules must define their authorized actors, record ownership, valid transitions, failure responses and source of truth before introducing their navigation. The current public catalog remains visible while internal academic entities are added through explicit mappings.
