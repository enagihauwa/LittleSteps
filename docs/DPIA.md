# LittleSteps — Data Protection Impact Assessment (DPIA)

**Status: DRAFT v0.1 for legal review (2026-11-23).** This is an engineering description of the system **as it is built today** (after TKT-071), prepared so that counsel and the owner can complete the assessment. It is **not legal advice** and it does not decide any legal question: every legal judgement is listed in section 12 as an open question. Where the system does not yet do something, this document says so.

Companion document: [NDPA_CHECKLIST.md](NDPA_CHECKLIST.md) (obligation by obligation, with gaps). Related: [SECURITY.md](SECURITY.md), [ARCHITECTURE.md](ARCHITECTURE.md), [PRD.md](PRD.md).

**Keep this document true.** It describes the shipped system. Whenever the data model, a processor, or a flow changes (for example the adaptive learning data of TKT-094, a mail provider, or the hosting choice), update this file and the privacy notice together, and bump `POLICY_VERSIONS` if the notice changes.

## 1. What the service is, and why an assessment is needed

LittleSteps is a web app of short, calm learning games for children aged 2 to 5. **A parent or guardian creates the account and stays in charge**; children never sign up, never have a password, and play inside the parent's signed-in browser. The app stores a small amount of learning data about each child (which activities they finished and how it went).

An assessment is prudent because the people the data is about are **young children**, who cannot consent or understand the risks, and because the data is a record of their learning over time. The scale is small (a family has at most six child profiles), nothing is sold or shared, and there is no profiling beyond showing the parent what their own child played. Whether the law **requires** a formal DPIA here is a question for counsel (section 12, Q1); this document is written so that it can serve as one.

## 2. Roles

| Role                                      | Who                               | Notes                                                                                                                                                                                                    |
| ----------------------------------------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Data subjects                             | Parents/guardians; their children | Children are represented by the parent.                                                                                                                                                                  |
| Controller                                | The owner/operator of LittleSteps | **Not yet identified in the product** (legal entity, address, registration status): open question Q2. The privacy notice names a contact address from configuration only.                                |
| Processors (planned, none contracted yet) | Hosting provider; email provider  | Hosting not chosen (PRD Q4); production email provider not chosen (PRD Q3). Locally, development uses Docker PostgreSQL and Mailpit and sends nothing outside the machine.                               |
| Other recipients                          | None                              | No analytics, advertising, social, payment or support-chat services exist in the code. The strict CSP and the child-code lint rule (TKT-071) stop the browser from loading or linking anything off-site. |

## 3. Data inventory (what is stored, from the actual schema)

Source: `prisma/schema.prisma`. Every table that holds a parent's or child's data has a `parentId` or `childId` column; a test lists those tables from the database and fails if a new one appears without being covered by deletion and export (TKT-070).

### 3.1 About the parent

| Data                      | Table / place                 | Purpose                         | Notes                                                                                                                                                                                                                     |
| ------------------------- | ----------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Email address             | `Parent.email`                | Log in, password reset emails   | Stored trimmed and lower-case. Directly identifies the parent.                                                                                                                                                            |
| Display name              | `Parent.displayName`          | Greeting                        | Free text up to 60 characters chosen by the parent; may be a real name.                                                                                                                                                   |
| Password                  | `Parent.passwordHash`         | Log in                          | Argon2id hash only (19 MiB, 2 passes). Never exported, never logged.                                                                                                                                                      |
| Break reminder setting    | `Parent.breakReminderMinutes` | Play-time reminder              | 5 to 120 minutes or off.                                                                                                                                                                                                  |
| Consent evidence          | `ConsentRecord`               | Show what was accepted and when | Type (privacy notice, terms, parental consent), policy version, time. **No IP address or device data** is stored with it.                                                                                                 |
| Login sessions            | `RefreshSession`              | Keep the parent signed in       | SHA-256 of a random token, family id, expiry, retired time. Removed on logout, password change or reset, and on expiry (hourly job). A used token of a sign-in still in use is kept until it expires, to recognise theft. |
| Password reset tokens     | `PasswordResetToken`          | Reset a forgotten password      | SHA-256 of a one-time token, 30-minute expiry, deleted when expired or used.                                                                                                                                              |
| Created and updated times | `createdAt`, `updatedAt`      | Housekeeping                    |                                                                                                                                                                                                                           |

### 3.2 About each child (at most six per parent)

| Data              | Table / place     | Purpose                          | Notes                                                                                                                            |
| ----------------- | ----------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Nickname          | `Child.nickname`  | Show the child's name in the app | Up to 20 characters, chosen by the parent. **Could be a real first name**; the notice asks only for a nickname.                  |
| Age group         | `Child.ageGroup`  | Choose suitable content          | One of a few bands (2, 3, 4, 5 years). **No date of birth.**                                                                     |
| Avatar            | `Child.avatarKey` | A friendly picture               | A key into a fixed list of drawn avatars. **No photo upload exists.**                                                            |
| Lesson progress   | `Progress`        | Show and save progress           | Status, best stars, completed and last-played times, per lesson.                                                                 |
| Activity attempts | `ActivityAttempt` | History, stars, parent dashboard | Per play of an activity: stars, correct count, hints used, second tries, the recorded answers (compact), start and finish times. |
| Badges            | `ChildReward`     | Positive reinforcement           | Which badge, when, and which attempt earned it.                                                                                  |

**Not collected, by design:** a child's full name, birthday, photo, voice, location, school, contacts, free text written by a child, device identifiers, advertising identifiers. Children cannot message anyone and are visible to no other family.

**Special categories:** none are collected on purpose. A record of learning could be argued to be sensitive for a child; counsel should say whether it is (Q3). The practice ideas shown to parents come from simple counts and make **no claim about ability or development**; a test scans the wording for such claims.

### 3.3 Technical data

| Data                    | Where                           | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------------------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sign-in cookies         | Parent's browser                | `httpOnly`, `SameSite=Lax`, `Secure` in production: an access cookie and a refresh cookie. Strictly necessary; no cookie banner.                                                                                                                                                                                                                                                                                                                                                                               |
| Browser storage         | Parent's browser only           | `ls.soundMuted`, `ls.calmMode`, `littlesteps.dashboard.child` (which child was last shown). Never sent to the server.                                                                                                                                                                                                                                                                                                                                                                                          |
| **Server request logs** | Host log store (not yet chosen) | One line per request: method, path with every id blanked (`/children/:id/progress`), status, time taken and a request id. **No headers** (so no device, language, referrer or IP address), no query string, no child or parent identifier (TKT-081). A server error is also logged with its details, which for a database error could include values (SECURITY_REVIEW.md F-14). The host or proxy will keep its own access logs, with IP addresses: not yet chosen or covered. Retention **not defined** (Q8). |
| Backups                 | Host                            | Database backups made by the host; the privacy notice says deleted data can remain in them for up to about 30 days. Not yet configured.                                                                                                                                                                                                                                                                                                                                                                        |
| Email in transit        | Mail provider (not chosen)      | Only the password reset email: the parent's address and a one-time link; **no name and no child data** are in the email.                                                                                                                                                                                                                                                                                                                                                                                       |

## 4. Purposes and lawful basis (as intended)

| Purpose                                          | Data used                                 | Basis (intended; counsel to confirm, Q4)         |
| ------------------------------------------------ | ----------------------------------------- | ------------------------------------------------ |
| Provide the account and keep it secure           | Parent email, password hash, sessions     | Contract/consent of the parent                   |
| Save and show a child's progress to their parent | Child profile, progress, attempts, badges | **Consent of the parent on behalf of the child** |
| Show gentle practice ideas to the parent         | Counts from attempts and progress         | Same consent; no automated decision with effect  |
| Send a password reset email on request           | Parent email                              | Contract/consent                                 |
| Prove what the parent accepted                   | Consent records                           | Legal obligation / legitimate interest (Q4)      |
| Run, secure and debug the service                | Request logs                              | Legitimate interest (Q4)                         |

**Purpose limitation:** the data is used only for these. There is no analytics, advertising, profiling for others, sale, or sharing. **Adaptive learning** (planned, TKT-094 to TKT-098, not built) would add per-skill practice data; it needs the owner's approval first and a DPIA update (section 11).

## 5. Data flows

1. **Registration:** the parent submits email, name and password and ticks **one combined box** ("I am the parent or guardian, and I agree to the privacy notice and the terms", with links) in the browser. The API stores the parent and **three consent records** (privacy notice, terms, parental consent) in one transaction. The versions come from one shared constant (`POLICY_VERSIONS`), also shown on the notice pages.
2. **Child setup:** the parent adds a nickname, age group and avatar. At most six per parent. Ownership is checked on every child route (another parent's child is a plain 404; an isolation test suite covers this).
3. **Play:** in child mode (inside the parent's session) the child starts and finishes activities. The browser sends only counts (hints, second tries, recorded answers); **the server works out the stars** and updates attempts, progress and badges in one transaction.
4. **Parent dashboard:** the API aggregates the child's data for the owning parent only (summary, history, practice ideas, report).
5. **Access and portability:** the parent can download all data or one child's as JSON after re-entering the password (TKT-070). The file is created in the browser and not uploaded.
6. **Erasure:** the parent can delete a child or the whole account after re-entering the password. The database cascades; a test proves every `parentId` and `childId` table ends with no rows.
7. **Password reset:** the API emails a one-time link (token in the part after `#`, so it is not sent to servers or logs) through the mail service.
8. **Logging:** each request is logged as described in 3.3.

**Cross-border transfers:** none today (development is local). Once hosting and mail providers are chosen, the data will be stored with them, possibly outside Nigeria. Q6.

## 6. Necessity and proportionality

- **Minimisation:** the schema has no field that is not used. Nickname, age band and avatar are the only child profile fields; there is no date of birth, photo or contact detail.
- **Accuracy:** the parent can edit their name and each child's details. **The parent's email address cannot be changed in the app yet** (gap).
- **Storage limitation:** data is kept while the account exists and erased on request (immediately in the database; up to about 30 days in host backups). Sessions and reset tokens expire and are removed hourly. There is **no automatic deletion of inactive accounts** and no defined log retention (gaps, Q7 and Q8).
- **Transparency:** a plain-language privacy notice and terms are public, versioned and linked from registration and every public page (TKT-069). They are drafts pending legal review.
- **Parents' rights:** access and portability (export), rectification (editing), erasure (deletion) and withdrawal of consent (deleting the account) are in the product. Restriction of processing and objection have no dedicated control; the contact address is the route (see the checklist).
- **Processors:** not yet engaged; contracts and a data-processing agreement with each are a launch task.

## 7. Risks to the people concerned, and how they are reduced

Likelihood and severity are engineering judgements (low, medium, high) for counsel to review. "Residual" is after the controls below.

| #   | Risk                                                                                    | L / S | Controls in place                                                                                                                                                                                                                   | Residual and notes                                                                                                                                                      |
| --- | --------------------------------------------------------------------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | Another family sees a child's data (broken access control)                              | L / H | Every child route checks ownership and answers 404 for another parent's child; default-deny guard; an isolation test suite and a route-coverage test; password re-entry for export and deletion                                     | Low. Re-run the isolation suite on every new child-scoped route.                                                                                                        |
| R2  | A stolen or guessed parent password gives access to children's data                     | M / H | Argon2id; common-password and pattern checks; per-IP limits and a per-email backoff; rotating hashed refresh tokens with reuse detection; password needed for sensitive actions; sessions ended on password change                  | Medium. **No multi-factor authentication** and **no breached-password check** (SECURITY.md). A shared IP limit applies until the client address is forwarded (TKT-100). |
| R3  | A data breach exposes the database                                                      | L / H | Minimal fields; password hashes only; no payment or identity data; hashed tokens; encrypted host backups (planned); strict CSP and headers                                                                                          | Medium until hosting is chosen and hardened. **No breach procedure is written yet** (runbook in TKT-088). The impact is lowered by how little is stored.                |
| R4  | The child is exposed to outside content or contact                                      | L / H | No messaging, no user content, no public profiles; strict CSP (same-origin only, no framing, no inline script); a build-time lint rule bans off-site links, new windows and iframes in child code; no third-party scripts           | Low. The parent gate is a **convenience barrier, not a security boundary**, and the notice says so.                                                                     |
| R5  | A child sets up an account or consent is given by someone who is not a parent           | M / M | Only a parent-style registration exists; a parental confirmation tick is recorded with the version and time                                                                                                                         | **Medium. There is no age or identity verification of the person who registers.** Counsel to say what is needed (Q5).                                                   |
| R6  | Learning data is misread as an assessment of the child, or used to label them           | M / M | Practice ideas use fixed, named rules on simple counts; neutral wording (a test bans words about delay, weakness or comparison); a fixed "not an assessment" note on the dashboard and in the terms; no comparison between children | Low. Keep the wording test; revisit if adaptive learning is added.                                                                                                      |
| R7  | Personal data lingers after deletion (backups, logs)                                    | M / L | Cascade deletion verified table by table; backup expiry stated in the notice; request logs hold no identifiers                                                                                                                      | Medium: **log and backup retention are not yet defined**, and the host's own access logs are not yet known.                                                             |
| R8  | Cookies or browser storage let another person on a shared device see a child's progress | M / L | Sign-in cookies are `httpOnly`; logout; the parent can log out; password for sensitive actions                                                                                                                                      | Low to medium. Shared family devices are a known limit; the notice asks parents to supervise the device.                                                                |
| R9  | The password reset flow reveals which emails have accounts, or the link leaks           | L / M | Identical answer for known and unknown emails; one-time hashed tokens in the URL fragment; short expiry; a small timing difference remains and is documented                                                                        | Low.                                                                                                                                                                    |
| R10 | A weak or missing policy text means consent is not informed                             | M / H | Plain-language, versioned notice and terms; consent recorded with the version                                                                                                                                                       | **Medium until counsel has reviewed the wording** (Q4). No re-consent flow exists for a later policy version.                                                           |
| R11 | A mail or hosting provider sees or keeps more than needed                               | M / M | The reset email holds only the address and a link; no child data is ever emailed; nothing else goes to a third party                                                                                                                | Open until providers are chosen and contracted (Q6).                                                                                                                    |
| R12 | Children's activity is tracked for advertising or analytics                             | L / H | There is none: no such code, and the CSP would block any third-party script or request                                                                                                                                              | Low.                                                                                                                                                                    |

## 8. Safeguards summary (where each is implemented)

Access control and isolation (child routes check ownership; a route-by-route isolation suite, TKT-076), password and session security (TKT-022 to TKT-026), consent evidence (TKT-027), notices (TKT-069), export and deletion (TKT-070), security headers, CSP and external-link guard (TKT-071), server-side scoring so a client cannot forge results, neutral parent wording (TKT-065), no uploads. Details: SECURITY.md.

## 9. Retention schedule (current behaviour)

| Data                         | Kept for                                                                               |
| ---------------------------- | -------------------------------------------------------------------------------------- |
| Parent and child data        | While the account exists; erased immediately in the database on deletion               |
| Deleted data in host backups | Until the backup expires (planned 14 to 30 days; not yet configured)                   |
| Refresh sessions             | Up to 30 days sliding; removed hourly after expiry, and on logout or password change   |
| Password reset tokens        | 30 minutes; removed when used or expired                                               |
| Request logs                 | **Not defined** (decision needed with hosting; suggest a short period such as 30 days) |
| Inactive accounts            | **Kept indefinitely**; no automatic deletion (decision needed)                         |

## 10. Rights handling (summary; the full mapping is in the checklist)

A request can come through the app (download, edit, delete) or by email to the contact address. There is **no written procedure, no identity check for an emailed request, and no response-time target** yet. A suggested rule: answer within 30 days, and treat an emailed request only as a prompt to sign in and use the in-app controls, because the app already re-checks the password.

## 11. Planned change: adaptive learning data (not built; needs owner approval)

TKT-094 would add, per child and per skill, a confidence level, an exposure count, last-practised and next-due times and a few recent question-variant ids. No free text, no device data, no comparison between children, not shared, no machine-learning service. It would be covered by the same consent, included in the export, deleted with the child, readable only by the owning parent, and switchable off or resettable by the parent (TKT-098). **Before it ships:** update this DPIA (new purpose, data and risk R6), the privacy notice and its version, the export field lists and the deletion test (they fail until updated), and get the owner's approval.

## 12. Open questions for counsel and the owner

| #   | Question                                                                                                                                                                                                                                                                                                                                      |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | Is a formal DPIA required under the Nigeria Data Protection Act 2023 for this processing (children's data, small scale)? Does this document satisfy it, or what must be added?                                                                                                                                                                |
| Q2  | Who is the data controller (legal entity)? Is registration with the Nigeria Data Protection Commission required at this scale, and is a Data Protection Officer needed? What must the notice say about the controller?                                                                                                                        |
| Q3  | Is a young child's record of learning "sensitive" data under the Act, and does that change the lawful basis or safeguards?                                                                                                                                                                                                                    |
| Q4  | Is parental consent the right lawful basis for each purpose in section 4, and is the wording of the notice, the terms and the parental confirmation sufficient? Is **one combined tick box** specific enough, or must the notice, the terms and the parental statement be separate choices? Which purposes could rely on legitimate interest? |
| Q5  | What level of age or identity check on the registering adult is needed to rely on parental consent? Is a tick box enough?                                                                                                                                                                                                                     |
| Q6  | Once hosting and email providers are chosen: what agreements are needed, and what rules apply if data is stored outside Nigeria (transfer mechanism, notice wording)?                                                                                                                                                                         |
| Q7  | Is a fixed retention period needed for inactive accounts, and what should it be?                                                                                                                                                                                                                                                              |
| Q8  | What retention period is acceptable for application logs, the host's access logs (which hold IP addresses) and backups, and what must the notice say about them?                                                                                                                                                                              |
| Q9  | What are the breach notification duties, to whom and by when, and who is responsible for the notice (the runbook in TKT-088 will follow the answer)?                                                                                                                                                                                          |
| Q10 | Must the notice and terms be re-accepted by existing parents when they change, and how is that to be recorded?                                                                                                                                                                                                                                |
| Q11 | Are the terms missing clauses that counsel would require (governing law, limitation of liability, children's use)? (None are included on purpose.)                                                                                                                                                                                            |
| Q12 | Does the planned adaptive learning feature raise any additional obligation?                                                                                                                                                                                                                                                                   |

## 13. Review and sign-off

| Item                                        | Status                                      |
| ------------------------------------------- | ------------------------------------------- |
| Engineering draft                           | Done (this document), 2026-11-23            |
| Peer review (checklist in the ticket)       | Pending                                     |
| Legal review                                | **Pending (launch blocker)**                |
| Owner decisions (Q2, Q7, Q8, hosting, mail) | **Pending**                                 |
| Re-review                                   | At each data model change and before launch |
