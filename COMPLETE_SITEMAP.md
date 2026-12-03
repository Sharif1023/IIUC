# Complete sitemap

## Public routes

| Path | Audience and content |
| --- | --- |
| `/` | Public homepage, program discovery, notices, events, campus media and admissions entry |
| `/explore` | Searchable site sections are collected in a public directory |
| `/explore/about` | University introduction, learning approach and achievements |
| `/explore/admissions` | Sample intake, admissions advertisement and application guide |
| `/apply` | Applicant registration or sign-in. An existing applicant continues to the application editor |
| `/explore/academics` | Programs, faculties, departments and award summaries |
| `/explore/research` | Research centers, academic journals and international conferences |
| `/explore/campus-life` | Facilities, library, studios, clubs, societies and student voices |
| `/explore/news` | University and campus stories |
| `/explore/notices` | Admissions, academic and campus notices |
| `/explore/events` | Featured and upcoming events with dates and venue information |
| `/explore/leadership` | Governance and the Vice-Chancellor's message |
| `/explore/international` | International collaboration |
| `/explore/alumni` | Alumni highlights |
| `/explore/galleries` | Campus photographs, a captioned silent film and a self-guided visual tour |
| `/explore/contact` | Service directory for admissions and portal access |
| `/explore/administration` | Administration, division pages, offices, responsibilities and staff contacts |
| `/explore/iqac` | Quality assurance, accreditation, reports, surveys, workshops and downloads |
| `/explore/library` | Central library facilities, catalogue, electronic resources and institutional repository |
| `/explore/careers` | Career information, job vacancies and recruitment application entry |
| `/explore/transport` | Bus routes, passenger groups, schedules, stops, special service and notices |
| `/explore/services` | Certificate verification, campus map, newsletter, sitemap and policy pages |
| `/faculties`, `/faculties/{slug}` | Faculties and institutes, dean, departments, facilities and related publications |
| `/departments`, `/departments/{slug}`, `/departments/{slug}/{topic}` | Department directory and course, outcomes, schedules, research, activity and contact pages |
| `/people`, `/people/{slug}` | Searchable faculty/staff directory and individual profiles |
| `/programs`, `/programs/{slug}`, `/programs/level/{track}` | Advanced finder, program profiles and eight study paths |

Published items resolve at `/explore/{section}/{slug}`. Unknown sections, withdrawn articles and a slug under the wrong section return a not-found response. The academic directory keeps existing filters and program detail URLs. The rich program finder accepts `q`, `level`, `faculty`, `department`, `award`, `delivery` and `sort`. A chosen program is passed to `/apply?program={slug}`.

News, notices and events support `/explore/{section}/category/{category}`. Each also has an `archive` category. Search and filters use `q`, `category`, `from`, `to`, `year` and `page`. News categories cover university, faculty, department, research, student achievements and press releases. Notice categories cover general, academic, admission, examination, results, administration, IQAC, library, jobs and holidays. Event categories cover upcoming, past, conferences, seminars, workshops and cultural events.

The [live sitemap](http://localhost:3000/explore/services/sitemap) groups published pages by topic. Sample resources include the [library catalogue](http://localhost:3000/explore/library/opac-catalogue), [bus schedules](http://localhost:3000/explore/transport/bus-schedule), [certificate verification](http://localhost:3000/explore/services/certificate-verification) and [campus map](http://localhost:3000/explore/services/campus-location).

## Portal routes

| Route | Function | Audience |
| --- | --- | --- |
| `/portal/login` | Sign in and choose a demo identity when enabled | Visitors |
| `/portal` or `/portal/dashboard` | Role-specific overview and quick actions | Signed-in users |
| `/portal/profile` | View account and edit display name | Owner |
| `/portal/notifications` | Read and mark notifications | Recipient |
| `/portal/modules` | Role-specific inventory of planned work | Signed-in users |
| `/portal/applications` | Start, save, reopen, submit and track applications | Applicant |
| `/portal/review` | Filter submissions and record a decision | Administrator, super administrator |
| `/portal/content` | Create, edit and publish website content | Super administrator |

Student, teacher, departmental, administrative, examination, finance, HR, library, applicant and super administrator areas share the portal router. A role hint such as `/portal?role=teacher` presents the appropriate entry context. The signed-in account determines the available actions.

## HTTP resources

| Methods | Route | Resource |
| --- | --- | --- |
| GET | `/api/content`, `/api/content/{slug}` | Published items, optionally filtered by kind and section |
| GET | `/api/content/{slug}/document` | Download a published item when its document flag is enabled |
| GET | `/api/search` | Public content and permitted workspace destinations |
| POST | `/api/newsletter` | Persist a subscription |
| POST | `/api/certificates/verify` | Published certificate reference status and award metadata |
| POST | `/api/recruitment` | Accept a submission against an open published vacancy |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | Applicant registration and session lifecycle |
| GET | `/api/auth/me`, `/api/auth/demo` | Current session and enabled demonstration identities |
| PATCH | `/api/profile` | Update own profile |
| GET, PATCH | `/api/notifications` | Retrieve and mark own notifications |
| GET, POST | `/api/applications` | Scoped application list or new applicant record |
| PATCH | `/api/applications/{id}` | Update own draft or decide a submitted record |
| GET, POST | `/api/cms` | Editorial catalog and creation |
| PATCH | `/api/cms/{id}` | Update publication fields or visibility |

## Planned destinations

Later navigation will expand each role workspace. Academic destinations cover enrollment, registration, classes, grading, curriculum, workload, exam scheduling and results. Administrative and operational destinations cover records, billing, employee leave, library circulation, facilities, access administration and reporting. The module directory lists these as planned work. URLs should be assigned when their workflows ship.
