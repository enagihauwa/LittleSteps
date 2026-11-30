# LittleSteps — NDPA 2023 compliance checklist

**Status: DRAFT v0.1 for legal review (2026-11-23).** This maps the kinds of obligation found in data-protection law (the Nigeria Data Protection Act 2023, with GDPR and children's-code ideas used as design references) to **what the system really does today**, and flags gaps. It is **engineering guidance, not legal advice**. It does not cite section numbers or decide whether any obligation applies: that is for counsel, and the questions are in [DPIA.md](DPIA.md) section 12 (Q1 to Q12). Where a row says "Gap", nothing is hidden: it is simply not built or not decided.

Legend: **Done** = implemented and tested · **Partly** = some of it · **Gap** = not built or not decided · **Counsel** = a legal judgement is needed before anyone can say.

## 1. Principles

| Principle                                | What the system does                                                                                                                      | Status | Evidence / where                                                                        |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------- |
| Lawful, fair and transparent processing  | Plain-language notice and terms before registration, versioned; consent recorded                                                          | Partly | TKT-069, TKT-027. Wording is a draft: **Counsel** (Q4).                                 |
| Purpose limitation                       | Data is used only to run the account, save and show progress and send reset emails; no analytics, advertising or sharing                  | Done   | DPIA section 4; no third-party code; strict CSP (TKT-071)                               |
| Data minimisation                        | Nickname, age band, avatar only for a child; no date of birth, photo or contact detail; parent: email, name, password hash                | Done   | `prisma/schema.prisma`; DPIA section 3                                                  |
| Accuracy                                 | Parent can edit their name and each child's details                                                                                       | Partly | **Gap:** the parent's email address cannot be changed in the app                        |
| Storage limitation                       | Deleted on request; sessions and reset tokens expire and are removed hourly                                                               | Partly | **Gap:** no deletion of inactive accounts (Q7); no defined log or backup retention (Q8) |
| Integrity and confidentiality (security) | Argon2id, hashed tokens, httpOnly cookies, ownership checks, rate limits, strict CSP and headers, password re-entry for sensitive actions | Partly | SECURITY.md. **Gaps:** no multi-factor authentication; no breached-password check       |
| Accountability                           | This DPIA and checklist; decisions recorded as ADRs; tests for isolation, export and deletion                                             | Partly | **Gap:** no record of processing activities document; controller not identified (Q2)    |

## 2. Lawful basis and consent

| Obligation                                                                 | What the system does                                                                                                                                                                                                                                                                 | Status  | Notes                                                                                                                                                                        |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A lawful basis for each purpose                                            | Intended: parental consent for the child's data; contract/consent for the account; legitimate interest for logs                                                                                                                                                                      | Counsel | Q3, Q4                                                                                                                                                                       |
| Valid consent: informed, specific, freely given, unambiguous, withdrawable | **One combined tick box** (not pre-ticked, required): "I am the parent or guardian, and I agree to the privacy notice and the terms", with links. The API stores it as three records (privacy notice, terms, parental consent) with version and time. Withdrawal: delete the account | Partly  | **Bundled:** one tick covers the notice, the terms and the parental statement. Whether that is specific enough, or separate ticks are needed, is a question for counsel (Q4) |
| Consent for a child's data given by a parent or guardian                   | The registering adult confirms they are the parent or guardian                                                                                                                                                                                                                       | Partly  | **Gap:** no age or identity verification of that adult (Q5). Children cannot register in the child area                                                                      |
| Evidence of consent                                                        | `ConsentRecord`: type, version, time. No IP or device data on purpose                                                                                                                                                                                                                | Done    | TKT-027; tests                                                                                                                                                               |
| Fresh consent when the policy changes                                      | The current version is stored; registration refuses stale versions                                                                                                                                                                                                                   | Gap     | **No re-consent flow** for existing parents when a version changes (Q10)                                                                                                     |
| Special rules for children's data                                          | Minimal child data; parent-managed; no profiling, advertising or public profiles; neutral wording                                                                                                                                                                                    | Counsel | Q3, Q5                                                                                                                                                                       |

## 3. Transparency (notice content)

| The notice should say                             | Where                                                      | Status                                                                                             |
| ------------------------------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| What is collected, about the parent and the child | `/privacy` sections "What we keep about you / your child"  | Done (draft)                                                                                       |
| Why, and the basis                                | "Why we use it" (consent)                                  | Done (draft); **Counsel** on the basis                                                             |
| Who receives it                                   | "No adverts, no tracking, no sharing"; the hosting service | Partly: **no provider is named yet**                                                               |
| Where it is stored, and transfers abroad          | "Where it is stored" (from configuration)                  | Gap: the hosting location is a placeholder until chosen (Q6)                                       |
| How long it is kept                               | "How long we keep it"                                      | Partly: log and backup periods undefined (Q8)                                                      |
| The parent's rights and how to use them           | "Your choices"                                             | Done (draft)                                                                                       |
| Who the controller is and how to contact them     | "Contact us" (address from configuration)                  | Gap: the controller is not named; the contact address is a fake placeholder (Q2)                   |
| Right to complain to the regulator                | "Your choices"                                             | Done (draft)                                                                                       |
| Cookies and browser storage                       | "Cookies and this device"                                  | Done (draft)                                                                                       |
| Technical request logs                            | Not mentioned; they hold no identifiers (TKT-081)          | Partly: the **host's** access logs (IP addresses) will need a sentence once hosting is chosen (Q8) |
| Changes to the notice                             | "Changes to this notice"                                   | Done (draft); see re-consent gap                                                                   |

## 4. Rights of the parent (and, through them, the child)

| Right                                              | How a parent exercises it today                                                              | Status | Notes                                                                        |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------- | ------ | ---------------------------------------------------------------------------- |
| Be informed                                        | Public notice before sign-up                                                                 | Partly | See section 3                                                                |
| Access                                             | **Download my data** (Settings) and **Download data** per child, password required (TKT-070) | Done   | JSON; no secrets; tested                                                     |
| Rectification                                      | Edit name, break reminder, and each child's nickname, age group and avatar                   | Partly | **Gap:** email address cannot be changed                                     |
| Erasure                                            | Delete a child or the account, password required; cascade verified table by table (TKT-070)  | Done   | Host backups can keep copies until they expire                               |
| Restrict processing                                | None in the product                                                                          | Gap    | Route: write to the contact address. Counsel: is a dedicated control needed? |
| Data portability                                   | The JSON export                                                                              | Done   | Machine-readable, but a bespoke format (`littlesteps-export-v1`)             |
| Object                                             | Delete the account; no profiling or marketing exists to object to                            | Partly |                                                                              |
| Not be subject to automated decisions              | None are made: practice ideas are shown to the parent as suggestions and decide nothing      | Done   | DPIA risk R6                                                                 |
| Withdraw consent                                   | Delete the account                                                                           | Partly | **Gap:** no "pause" or "withdraw but keep" option                            |
| A written procedure and response time for requests | Not written                                                                                  | Gap    | Suggested: 30 days; sign in and use the in-app controls (DPIA section 10)    |

## 5. Security measures (technical and organisational)

| Measure                                                        | Status | Where                                                                                                                      |
| -------------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------- |
| Password hashing with a modern algorithm                       | Done   | Argon2id, TKT-022                                                                                                          |
| Session security (httpOnly cookies, rotation, reuse detection) | Done   | TKT-023                                                                                                                    |
| Rate limiting and login backoff                                | Done   | TKT-024. Shared per-IP bucket until the client address is forwarded: **Gap**, TKT-100                                      |
| Access control and isolation between families                  | Done   | Ownership on every child route; route-by-route isolation suite (TKT-076)                                                   |
| Re-authentication for sensitive actions                        | Done   | Change password, delete, export                                                                                            |
| Transport encryption (HTTPS) and HSTS                          | Gap    | Depends on hosting. SECURITY.md section 10                                                                                 |
| Browser protections (CSP, frame, referrer, permissions)        | Done   | TKT-071                                                                                                                    |
| Input validation, no injection                                 | Done   | Global validation pipe; Prisma parameterised queries                                                                       |
| Secrets management, no secrets in code or logs                 | Done   | Environment only; pino redaction                                                                                           |
| Logging without credentials                                    | Done   | No headers, query strings or ids in request logs (TKT-081, tested). Server error details and retention are open (DPIA 3.3) |
| Encrypted backups, restore tested                              | Gap    | Host decision; TKT-088 verifies                                                                                            |
| Multi-factor authentication                                    | Gap    | Not planned; counsel/owner to judge for the risk                                                                           |
| Dependency and secret scanning                                 | Partly | CI work in the testing epic                                                                                                |
| Staff access control and confidentiality                       | Gap    | No staff beyond the owner yet; procedure needed if that changes                                                            |

## 6. Organisational and regulatory

| Obligation                                                       | Status  | Notes                                                                 |
| ---------------------------------------------------------------- | ------- | --------------------------------------------------------------------- |
| Identify the controller; register with the regulator if required | Counsel | Q2. Depends on scale and the Act's thresholds                         |
| Appoint a Data Protection Officer if required                    | Counsel | Q2                                                                    |
| A DPIA for high-risk processing                                  | Partly  | [DPIA.md](DPIA.md) is the engineering draft (Q1)                      |
| Record of processing activities                                  | Gap     | DPIA sections 3 to 5 hold the content; a formal register is not made  |
| Processor contracts (hosting, email)                             | Gap     | Providers not chosen (PRD Q3, Q4). Needed before launch               |
| Cross-border transfer rules                                      | Gap     | Depends on where the providers store data (Q6)                        |
| Personal data breach procedure and notification                  | Gap     | Runbook is part of TKT-088; the duty and time limit need counsel (Q9) |
| Compliance audit / annual returns if applicable                  | Counsel | Q2                                                                    |
| Privacy by design and default                                    | Done    | Minimal fields, safe defaults, no tracking, parent-managed accounts   |
| Training and awareness for anyone with access                    | Gap     | Not relevant until there are people besides the owner                 |

## 7. What should happen next (for the owner; none of this was added to the backlog)

Gaps that are **small engineering items**, only if the owner wants them (they are outside the original plan): allow a parent to change their email address; a re-consent step when the policy version changes; a "pause" option; deletion of long-inactive accounts; a log-retention setting. Gaps that **need a decision or a contract**: hosting and mail providers, log and backup periods, the controller's identity and registration, the breach procedure (TKT-088), and legal review of the notice and terms. The questions for counsel are DPIA section 12.
