# Development roadmap

The foundation integrates the public website and ERP. Each milestone extends the existing database through versioned migrations and keeps public URLs and existing workflow contracts compatible.

| Phase | Proposed delivery | Exit evidence |
| --- | --- | --- |
| 1. Foundation | Original public site, bilingual navigation, editable catalog, ten role workspaces, registration and sessions, applicant drafts/submission, decision workflow, CMS, notifications and shared persistence | Demonstrate a program-to-application-to-review journey and an editorial publication change. Run build, lint, type and workflow checks |
| 2. Complete public website | Institutional, academic, research, library, quality assurance, campus, publication, recruitment, transport and public services | Verify every published route, run the public workflows and demonstrate compatibility with Phase 1 data |
| 3. CMS authoring | Form-based editing for published records, structured academic metadata, downloads, relationships, editorial validation and workflow improvements | An editor updates a structured page and sees the revision reflected in the relevant directory and detail route |
| Later ERP work | Academic structure and enrollment, teaching and assessment, examination and records, finance and HR, library circulation and campus operations | Validate each workflow against correct roles, source data and release criteria |
| Institutional readiness | Verified content, account lifecycle, deployment, backups, restore drills, accessibility review, observability and support | Institution accepts a controlled pilot after a recovery and access review |

## Continuity

- Keep demo credentials, media, sample content and test records identifiable. Replace sample material with approved content before an institutional rollout.
- Extend role checks alongside each new operation. Dashboard visibility alone does not protect a record.
- Test migrations against a copy containing Phase 1 data. Preserve stable publication slugs, application references and final admission decisions.
- Introduce integration adapters for email delivery, identity providers, payments and media storage when their agreements and operational requirements are available.
- Update the status, sitemap, specifications, role matrix, database design and checklist at each accepted milestone.
