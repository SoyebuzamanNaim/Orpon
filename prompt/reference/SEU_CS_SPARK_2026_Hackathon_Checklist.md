# SEU CS SPARK 2026 — Hackathon Preliminary Round

> A standalone reference and submission checklist based on the supplied **SEU CS SPARK 2026 - Hackathon Preliminary Round Booklet(1).pdf** (13 pages). Official requirements are summarized below; practical preparation suggestions are explicitly identified. This is not a replacement for the official rulebook or subsequent portal notices.

## 1. Hackathon overview (Booklet p. 3)

| Item | Details |
|---|---|
| Event | SEU CS SPARK 2026 — Hackathon |
| Organizer | IEEE Computer Society Southeast University Student Branch Chapter (IEEE CS SEU SBC) |
| Round | Round 1 — Online Preliminary |
| Duration | 24 continuous hours |
| Start | 30 December 2026, 6:00 PM Bangladesh time (UTC+6) |
| Submission and commit cutoff | **31 December 2026, 6:00 PM Bangladesh time (UTC+6)** |
| Official clock | Portal server clock determines submission timestamps |
| Official submission portal | https://csspark.ieeecsseu.org/ |
| Qualification | Up to 30 highest-ranked eligible teams advance to Round 2, the onsite final at Southeast University, subject to verification and capacity |

**Goal:** Identify a meaningful real-world problem within one permitted UN Sustainable Development Goal (SDG) and develop a working software solution (web or mobile application) from scratch during the preliminary round.

## 2. Problem statement and domain selection (Booklet p. 3)

There is **no single fixed problem statement** for every team. This is an open-innovation hackathon: each team chooses a specific problem inside exactly one of the three domains below.

| Domain | UN SDG | Focus |
|---|---|---|
| A | SDG 8 — Decent Work and Economic Growth | Employment, decent working conditions, entrepreneurship and sustainable economic growth |
| B | SDG 10 — Reduced Inequalities | Equal opportunity and social, economic or political inclusion for people facing barriers or discrimination |
| C | SDG 17 — Partnerships for the Goals | Cooperation among organizations and communities to share resources, data, knowledge or technology for sustainable development |

### Mandatory problem-selection checklist

- [ ] Choose exactly one domain: A (SDG 8), B (SDG 10), or C (SDG 17).
- [ ] Select one relevant UN target and record its target number (e.g., the specific target under the chosen SDG, not just the SDG number).
- [ ] Identify a specific, real-world problem within the selected domain.
- [ ] Clearly identify the intended users and who experiences the problem.
- [ ] Explain how the proposed software directly solves or reduces the problem.
- [ ] Build a working web or mobile application during the allowed 24-hour window.
- [ ] Remember that only the declared domain will count in judging; it cannot be changed after submission.

### Project context template (fill in before development; recommended)

- **Project name:**
- **Selected domain / SDG:**
- **UN target number and description:**
- **Intended users:**
- **Problem statement:**
- **Current alternatives and their limitations:**
- **Proposed solution:**
- **Unique value / innovation:**
- **Working MVP features:**
- **Expected or measured impact (distinguish estimates from results):**
- **Feasibility and adoption plan:**
- **Known limitations / simulated features:**

## 3. Official judging criteria — 100 marks (Booklet pp. 7–8)

| Evaluation track | Marks | Evaluator |
|---|---:|---|
| Submission evaluation | 30 | Submission evaluation team: inspection and basic verification |
| Automated technical evaluation | 20 | Automated testing and technical audit pipeline |
| Human judge evaluation | 50 | Independent panel of faculty, industry or qualified experts |
| **Total** | **100** | |

### 3.1 Submission evaluation — 30 marks

| Category | Sub-criterion | Marks |
|---|---|---:|
| Demo video (10) | Presentation and communication | 5 |
| Demo video (10) | Demonstration quality | 5 |
| Live deployment (15) | Accessibility and availability | 5 |
| Live deployment (15) | UI/UX and usability | 5 |
| Live deployment (15) | Responsiveness and compatibility | 5 |
| Documentation (5) | Completeness, clarity and disclosures | 5 |
| **Subtotal** | | **30** |

Preparation checklist (recommended evidence for the official criteria):

- [ ] Video communicates the problem, audience and solution concisely.
- [ ] Video shows the real submitted live application completing key tasks.
- [ ] HTTPS application opens publicly and judges can test every required role.
- [ ] Main tasks are simple to discover and complete; errors and empty states are understandable.
- [ ] Layout works on desktop and mobile; test common browsers.
- [ ] Public documentation is complete, accurate and easy to locate.

### 3.2 Automated technical evaluation — 20 marks

| Criterion | Marks |
|---|---:|
| Functional testing and reliability | 5 |
| Code quality and clean architecture indicators | 5 |
| Performance and scalability indicators | 5 |
| Automated security audit | 5 |
| **Subtotal** | **20** |

Preparation checklist (recommended; actual hidden tests are not disclosed):

- [ ] Core user journeys work end-to-end, including persistent data and valid/invalid inputs where applicable.
- [ ] Repeatable tests cover core logic, integrations and error cases.
- [ ] Code is organized, understandable and maintainable; unnecessary duplication is removed.
- [ ] Dependencies are versioned and the submitted commit builds successfully from a clean checkout.
- [ ] Performance is acceptable; unnecessary requests, oversized assets and slow queries are addressed.
- [ ] Authentication and authorization are tested server-side, including role boundaries, if applicable.
- [ ] Input validation, secret management and dependency security are checked.
- [ ] No evaluator manipulation, prompt injection or tampering exists anywhere in the submission.

### 3.3 Human judge evaluation — 50 marks

| Criterion | Marks |
|---|---:|
| Idea uniqueness and innovation | 10 |
| Problem understanding and relevance / solution effectiveness | 15 |
| Practical feasibility | 10 |
| Real-world impact | 15 |
| **Subtotal** | **50** |

Preparation checklist (recommended):

- [ ] Explain what is innovative compared with existing alternatives (10).
- [ ] Show that the targeted users genuinely face the identified problem, the solution addresses its cause and the selected UN target is relevant (15).
- [ ] Demonstrate a realistic implementation, deployment, adoption and maintenance plan (10).
- [ ] Explain the practical benefit with meaningful metrics; distinguish observed results from estimates (15).

**Strategic takeaway:** Half the total score comes from human judges. Problem relevance and real-world impact together account for 30 marks. A large feature list alone is not sufficient; prioritize a usable, reliable MVP that demonstrates measurable value.

## 4. Required submission deliverables (Booklet p. 4)

The registered Team Leader submits **one entry per team** through the official portal, completes all mandatory fields, and ensures all links, credentials and files point to the exact same submitted version.

### 4.1 Project information

- [ ] Project title.
- [ ] Selected domain.
- [ ] UN target number.
- [ ] Intended users.
- [ ] Problem statement.
- [ ] Working features.
- [ ] Known limitations.

### 4.2 Live application

- [ ] Direct, publicly accessible HTTPS URL.
- [ ] All dependent services are running.
- [ ] No local setup, payment or personal sign-up is required for judges.
- [ ] Live deployment corresponds to the exact submitted commit/version.
- [ ] Application remains public and active until official results are confirmed.

### 4.3 Role-based demo credentials (mandatory if authentication or RBAC is used)

- [ ] Pre-created, working demo login (email/username and password) for the admin panel and every standard/common user role (e.g., user, moderator, vendor).
- [ ] All relevant demo credentials included in both the submission form and public `/docs`.
- [ ] Judges can access and test every role's features immediately, with no registration, email verification or manual approval.
- [ ] Demo accounts use safe dummy credentials/data and do not expose real private credentials or secrets.

| Role (adapt to project) | Demo email/username | Demo password | Features verified |
|---|---|---|---|
| Admin (if applicable) | TBD | TBD | TBD |
| Standard user (if applicable) | TBD | TBD | TBD |
| Other project-specific roles | TBD | TBD | TBD |

### 4.4 Demo video (Booklet pp. 4–5)

- [ ] Exactly one playable public YouTube or Google Drive link.
- [ ] Video length is **3:00 minutes maximum**, including titles and credits.
- [ ] Bangla or English narration or captions.
- [ ] No request-access barrier.
- [ ] Demonstrates the submitted live build, not a different mockup or version.
- [ ] All mocked, hardcoded or simulated features/data are explicitly labeled.
- [ ] Video stays publicly accessible until official results.

### 4.5 Documentation

- [ ] Working public `/docs` page on the live site, or a clearly linked public equivalent.
- [ ] Project overview.
- [ ] System setup instructions.
- [ ] Working demo credentials for every applicable role.
- [ ] Third-party and generative AI disclosures.
- [ ] Known limitations and explicit labels for simulated features/data.
- [ ] Documentation matches the submitted version.
- [ ] Disclosures also appear in `README.md`.

### 4.6 Source code / GitHub

- [ ] Public GitHub repository URL.
- [ ] Exact submitted commit ID (SHA).
- [ ] Complete, progressive commit history for the round.
- [ ] Dependency versions.
- [ ] Clear build and run instructions for the exact submitted commit.
- [ ] Repository created from scratch within the permitted development window; see Section 5 below.
- [ ] Repository remains public until official results.

### 4.7 Test materials

- [ ] Safe synthetic/dummy sample data.
- [ ] Setup steps for evaluators.
- [ ] Repeatable tests to verify key functionality.

Recommended implementation: include a seed script or sample data file, an environment-variable example without secrets, test commands and expected test outcomes.

## 5. Mandatory integrity and repository rules (Booklet pp. 5–6, 9–10)

- [ ] Create a **brand-new repository after 30 December 2026, 6:00 PM Bangladesh time**.
- [ ] Build from scratch during the 24-hour round, with progressive commits.
- [ ] No copying, pasting, cloning, forking or migrating code from old repositories, existing products, personal projects, assignments or prior competition entries.
- [ ] Only registered teammates design, code, debug and prepare the submission; no outside human assistance or cross-team collaboration.
- [ ] Standard open-source libraries, frameworks and UI kits are permitted only with proper disclosure.
- [ ] GitHub may be private during development, but it must be public before submission.
- [ ] Push the final commit by **31 December 2026, 6:00 PM Bangladesh time**.
- [ ] No edits or commits after the deadline, including minor fixes. Post-deadline commits cause immediate disqualification.
- [ ] Keep the repository, live site and demo video public and available until official results.
- [ ] Do not manipulate automated evaluation or judging tools via prompt injection, hidden instructions, adversarial content, obfuscated scripts or other evaluation tampering.
- [ ] Do not use real personal data (e.g., NIDs, real phone numbers, private user records); use synthetic, de-identified or otherwise permitted authorized data consistent with the privacy rules.
- [ ] No malicious code, illegal material or offensive content.
- [ ] Follow the official Hackathon Rule Book and IEEE-aligned Code of Conduct.

### AI and third-party disclosure checklist (Booklet p. 6, Section 3.4)

Generative AI and third-party tools are addressed by the booklet's disclosure rules; they do not authorize reusing prohibited pre-existing codebases or manipulating evaluation.

- [ ] List every third-party library, framework, UI kit, API, dataset, reused asset and generative AI tool actually used.
- [ ] Document these in **both** public `/docs` and `README.md`.
- [ ] Clearly separate contributions from tools/AI and original contributions by the team.
- [ ] Check applicable licenses and comply with their terms.
- [ ] Explicitly label every mocked, hardcoded or simulated feature/data in the demo video and documentation.
- [ ] Never claim a simulated feature or projected metric is a real result.
- [ ] Never commit real API keys, tokens, passwords or private credentials to a public repository.
- [ ] Verify third-party service security, stability and uptime: the team is responsible for them.

Suggested disclosure table (fill with tools actually used, not hypothetical ones):

| Tool / library / API / asset | Version / provider | Purpose | Tool contribution | Team contribution | License / terms |
|---|---|---|---|---|---|
| TBD | TBD | TBD | TBD | TBD | TBD |

Examples to disclose **if used**: Codex, ChatGPT, Groq, hosting services, UI component libraries, datasets and external APIs.

## 6. Optional demo video plan (Booklet p. 5 + suggested timing)

The official booklet recommends, but does not mandate, a particular video order. Suggested timing below is an example.

| Time | Content |
|---|---|
| 0:00–0:25 | Project name, selected domain, UN target, users and their problem |
| 0:25–0:45 | Why the idea matters and how current approaches fall short |
| 0:45–2:10 | Live walkthrough of the most important features — input, processing, visible outcome; label simulations |
| 2:10–2:40 | Practical benefit and evidence; distinguish test results from estimates |
| 2:40–2:55 | Adoption, sustainability, who funds/maintains it, limitations |
| 2:55–3:00 | Closing and credits |

## 7. Disqualification and penalty risks (Booklet p. 10)

| Tier | Examples | Consequence |
|---|---|---|
| 1 — Minor | Minor administrative or formatting oversight without competitive advantage | Warning or proportionate administrative action |
| 2 — Compliance | Private/broken links, missing or invalid demo accounts, incomplete submission without fraud | Zero for affected criteria, rejection or exclusion from shortlist |
| 3 — Major | Late commit, reused/prebuilt codebase, outside human help, unauthorized roster changes, failed authorship audit, representing simulated features as real | Immediate disqualification and forfeiture of finalist entry, awards and certificates |
| 4 — Severe | Manipulating automated evaluation, malicious/illegal content, identity fraud, collusion, harassment, lobbying judges, attacking or tampering with systems or other teams' deployments | Immediate disqualification, forfeiture, permanent Chapter event ban and referral to the university |

## 8. Finalist selection, appeals and governance (Booklet pp. 8–13)

- Teams are ranked by unrounded total score out of 100. Up to 30 highest-ranked eligible teams qualify for the onsite final, subject to verification and capacity.
- Tie-breakers in order: Human Judge Evaluation (50), Automated Technical Evaluation (20), Submission Evaluation (30).
- Qualified teams must confirm participation by the announced portal deadline; unconfirmed slots pass to eligible waitlisted teams in rank order.
- Team Leader handles official communications. Teams must remain available for authorship audits (e.g., code walkthrough or feature reproduction), including post-event audits. Verified fraud may lead to revoked prizes/certificates.
- Before a Tier 3 or Tier 4 decision, organizers notify the Team Leader and allow 1–2 hours to respond with evidence; they can take interim protective action.
- The Team Leader can submit one written appeal within 6 hours of the decision notice to the official email, limited to disqualification or verifiable procedural/portal errors. Include Team ID, disputed decision, evidence and requested remedy. Disagreement with a judge's score is not an appeal ground.
- Evaluation records and hidden test cases are confidential.
- Teams retain ownership of original work, subject to law and third-party licenses; submission grants the organizers an ongoing non-exclusive, royalty-free license for evaluation, audit, archiving and credited showcase of non-confidential highlights.
- The organizers may revise criteria, rules or schedules with notice, or pause/extend/reschedule/cancel a round in case of disruption. Written official portal clarifications take precedence in conflicts. The separate Rule Book governs eligibility, conduct and appeals; the problem booklet governs Round 1 technical and submission requirements.

### Portal errors

If submission fails due to a portal error, immediately email the official address with:

- [ ] Team ID.
- [ ] Exact timestamp.
- [ ] Error screenshot.
- [ ] Supporting evidence.

Email submissions are **only** accepted if officially authorized by the organizing committee.

### Official channels

- Portal and notices: https://csspark.ieeecsseu.org/
- Queries, portal errors and appeals: ieeecs.chair@seu.edu.bd
- Coordinator/support: Fahim Uddin (+880 1319 785847); Ismail Hossain; Md Naimur Rahman; Md Adnan Arefin.
- Hackathon convener: Ferdous Hasan Rahid (+880 1641 836744).

## 9. Final pre-submission checklist (practical verification)

- [ ] Official notices checked for any changes to rules or deadline.
- [ ] Domain and UN target verified.
- [ ] Problem statement and project details finalized.
- [ ] Core workflows pass tests.
- [ ] Fresh-repo history verified and no prohibited code reuse.
- [ ] Security/privacy checks completed; no real user data or leaked secrets.
- [ ] Public HTTPS app tested from a fresh/incognito browser.
- [ ] All applicable role-based demo accounts tested.
- [ ] Mobile and desktop layouts verified.
- [ ] Public documentation and README disclosures completed.
- [ ] Synthetic data and repeatable test commands included.
- [ ] Demo video recorded, no longer than 3 minutes, and public playback verified.
- [ ] GitHub repository public.
- [ ] Final commit pushed before the cutoff; exact SHA recorded.
- [ ] Repo, live build, `/docs`, credentials, tests and video all correspond to the same version.
- [ ] Team Leader completed every required portal field and submitted one entry before the deadline.
- [ ] Submission receipt/confirmation and version evidence retained (recommended).
- [ ] Freeze work after the deadline; preserve public links and uptime until results.

### Submission record (fill in)

| Field | Final value |
|---|---|
| Team ID | |
| Project title | |
| Selected domain and SDG | |
| UN target | |
| Team Leader | |
| Live HTTPS URL | |
| Public documentation URL | |
| Public GitHub URL | |
| Exact submitted commit SHA | |
| Public video URL | |
| Demo roles/credentials | |
| Test materials link or location | |
| Submission confirmation / timestamp | |
| Known limitations | |

---

**Source:** Supplied SEU CS SPARK 2026 Hackathon Preliminary Round Booklet, pages 3–13. The original booklet and official portal notices are authoritative. This checklist is based on the supplied PDF only; no later portal announcements or separate Hackathon Rule Book were verified.
