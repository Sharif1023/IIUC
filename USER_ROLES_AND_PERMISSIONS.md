# User roles and permissions

Every signed-in account has one server-assigned role. Public registration always creates an applicant. Role labels in portal URLs select an entry context. Access decisions use the account and session stored on the server.

| Role | Current access | Planned specialized responsibilities |
| --- | --- | --- |
| Visitor | Published catalog and pages, search, subscription, applicant registration | Public service directory |
| Applicant | Own draft, submission, decision, profile and notifications | Interviews, offer acceptance and enrollment handover |
| Student | Personal dashboard, profile, notifications, search and module directory | Course registration, timetable, academic record and fee statement |
| Teacher | Personal workspace and shared account features | Teaching assignments, attendance and assessment entry |
| Department and faculty | Personal workspace and shared account features | Curriculum ownership, teaching load and departmental planning |
| Administration | Shared account features and admissions review of submitted applications | Student records, requests and institutional reports |
| Examination | Personal workspace and shared account features | Exam plans, marks moderation and result release |
| Finance and accounts | Personal workspace and shared account features | Fees, receipts, reconciliation, ledger and budgets |
| HR and employee | Personal workspace and shared account features | Personnel, attendance, leave and payroll |
| Library and operations | Personal workspace and shared account features | Catalog, circulation and facilities requests |
| Super administrator | Shared account features, admissions review, published and draft CMS records | User provisioning, permission management and central audit reporting |

## Scope enforced by the API

- Public content and search expose published materials. Authenticated users may also see search results for workspace destinations allowed by their role.
- Profile updates change the signed-in user's name. The API derives the affected user from the session. Notification reads and mark-read actions use the same ownership boundary.
- Applicants select a program and write their own statement. Once submitted, the statement is read-only. Another applicant's draft is inaccessible by ID.
- Only administration and super administration can record an admissions decision. Their queues exclude drafts. A reviewer can record exactly one final decision for a submission.
- CMS writing, draft listing and publication or withdrawal require the super administrator. A saved draft becomes public only after publication.
- Public signup cannot grant an administrative role. An optional bootstrap administrator is provisioned server-side from environment values. Demo credentials are available only when the demo-account setting permits them.

## Session lifecycle

Registration or sign-in creates a random session token. The browser receives an HTTP-only SameSite cookie and PostgreSQL holds the token digest and expiry. A successful login replaces the previous session for the current browser. Logout revokes that token. Production uses secure cookies by default. Access to real institutional records would require institution-approved provisioning, account recovery and lifecycle processes in later phases.
