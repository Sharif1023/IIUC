# User roles and permissions

Each account keeps a base role for existing portal compatibility and can have multiple server-assigned permission roles. Public registration creates an applicant when enabled. Role labels in portal URLs select an entry context. The server enforces identity, account status, permission grants and ownership.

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
- An account needs admissions review permission to record a decision. A read-only admissions grant permits queue access. Neither queue exposes applicant drafts, and a reviewer can record one final decision per submission.
- Editorial read, write, review, approve and publish actions enforce separate grants. Public content reads use the active published revision. The existing direct-publish compatibility route remains limited to the super administrator.
- Public signup cannot grant an administrative role. An optional bootstrap administrator is provisioned server-side from environment values. Demo credentials are available only when the demo-account setting permits them.

## Session lifecycle

Registration or sign-in creates a random session token when the account is eligible. The browser receives an HTTP-only SameSite cookie, and PostgreSQL holds the token digest and expiry. A successful login replaces the previous session for the current browser. Logout revokes that token. Password reset and account suspension revoke sessions. Production uses secure cookies by default.

The Phase 3 catalog seeds 23 requested institutional roles and the applicant role. Site administrators manage settings, the editorial team receives content and media grants, admissions officers receive queue and decision grants, and auditors receive read-only reporting access. Specialist grants reserve boundaries for later ERP workflows. Optional TOTP MFA requires a configured encryption key, and verified email delivery requires a configured HTTPS adapter.
