# LittleSteps — User Stories and Acceptance Criteria

Format: **US-ID** As a ⟨role⟩, I want ⟨goal⟩ so that ⟨benefit⟩. Acceptance criteria (AC) use Given/When/Then. Linked requirement IDs refer to [PRD.md](PRD.md).

## Authentication (EPIC 04)

**US-01 Register** — As a parent, I want to create an account so that I can set up profiles for my child. _(FR-A1)_

- AC1 Given valid email, password (≥ 10 chars) and consent ticked, when I submit, then my account is created and I am signed in.
- AC2 Given an email already in use, then I see a generic "could not create account" style message that does not confirm account existence beyond what is necessary.
- AC3 Given consent unticked, then submission is blocked with an inline explanation.
- AC4 Passwords are never returned by the API or logged.

**US-02 Login/logout** — As a parent, I want to sign in and out securely. _(FR-A2)_

- AC1 Valid credentials start a session via httpOnly cookies. AC2 Invalid credentials show a generic error. AC3 Repeated failures are rate limited. AC4 Logout revokes the refresh session and clears cookies.

**US-03 Reset password** — As a parent, I want to reset a forgotten password. _(FR-A3)_

- AC1 Requesting a reset always shows the same confirmation regardless of whether the email exists. AC2 The emailed link works once and expires (default 30 min). AC3 After reset all existing sessions are revoked.

**US-04 Manage profile** — As a parent, I want to edit my name, change my password or delete my account. _(FR-A4, FR-A5)_

- AC1 Changing password requires the current password. AC2 Deleting the account requires password confirmation and removes parent, children and all child data. AC3 After deletion the session is invalid.

## Child profiles (EPIC 05)

**US-05 Create child profile** — As a parent, I want to add a child with a nickname and age group. _(FR-C1)_

- AC1 Nickname 1–20 chars, age group required, avatar chosen from a fixed set. AC2 No other personal data is requested. AC3 Maximum of 6 profiles per parent with a clear message at the limit.

**US-06 Manage profiles** — As a parent, I want to edit or delete a profile. _(FR-C1, FR-D4)_

- AC1 Edits save and reflect immediately. AC2 Deleting requires confirmation and removes all of that child's progress and rewards.

**US-07 Isolation** — As a parent, I want my children's data to be private. _(FR-C2)_

- AC1 Requests for another parent's child return 404. AC2 Covered by automated isolation tests on every child-scoped endpoint.

**US-08 Enter and leave child mode** — As a parent, I want to hand the device to my child without exposing account settings. _(FR-C3)_

- AC1 Selecting a profile opens the child dashboard with no account/settings links. AC2 Leaving child mode requires the parent gate. AC3 Child routes never display email or other account information.

## Child experience (EPICS 06–08)

**US-09 Child dashboard** — As a child, I want to see colourful pictures I can tap to start learning. _(FR-L2)_

- AC1 Shows a greeting with the child's nickname and avatar, category tiles with icons, progress stars, and a rewards shelf preview. AC2 All tiles are ≥ 64 px with accessible names. AC3 Audio greeting available via a speaker button.

**US-10 Alphabet** — As a child, I want to see and hear letters with pictures. _(FR-L5)_

- AC1 Each letter card shows uppercase and lowercase, plays the sound/name on tap, and shows an object ("A is for Apple"). AC2 A matching exercise pairs letters with pictures. AC3 All 26 letters are covered.

**US-11 Numbers** — As a child, I want to count things and learn numbers 1–20.

- AC1 Number cards with audio. AC2 Tap-to-count objects with spoken counting. AC3 Match number to quantity.

**US-12 Colours and shapes** — As a child, I want to find colours and shapes.

- AC1 Primary colours identified and matched to objects. AC2 Shapes identified and sorted. AC3 Colour is never the only cue where shape/label is needed (colour-blind friendly).

**US-13 Animals and sounds** — As a child, I want to hear animals and match them to sounds.

- AC1 Animal card shows picture and name and plays sound. AC2 Matching exercise pairs animal with sound.

**US-14 Everyday objects** — As a child, I want to learn things around me (fruit, household, body parts, transport).

- AC1 Four sub-topics with cards and a sorting or matching activity each.

**US-15 Play games** — As a child, I want to drag, tap and match pictures. _(FR-G1–G5)_

- AC1 Each game works with touch, mouse and keyboard. AC2 A wrong answer shows a gentle wiggle and "try again"; never red crosses or buzzers. AC3 After two misses a hint highlights the right answer.

**US-16 Calm pacing** — As a parent, I want the app not to pressure my child into long sessions. _(FR-R4, FR-R5)_

- AC1 No streaks or timers. AC2 Break reminder appears after the configured minutes. AC3 The reminder is calm, dismissible by the parent gate only.

**US-17 Accessibility** — As a child with different abilities (or a parent assisting), I want to use the app in different ways. _(NFR-3)_

- AC1 Reduced-motion setting disables large animations. AC2 Instructions have visible equivalents. AC3 Focus is always visible and logical.

## Progress and rewards (EPICS 09–10)

**US-18 Record progress** — As a parent, I want my child's completed activities saved. _(FR-P1–P3)_

- AC1 Completing an activity creates an attempt record on the server. AC2 Completing all required activities marks the lesson completed. AC3 Replaying updates best stars but never lowers it.

**US-19 Earn rewards** — As a child, I want stars and badges so that I feel proud. _(FR-R1–R3)_

- AC1 Stars 1–3 per activity, minimum 1. AC2 Badges are awarded once. AC3 A cheerful animation plays and respects reduced motion.

## Parent dashboard (EPIC 11)

**US-20 View progress** — As a parent, I want a summary of what my child has done. _(FR-D1)_

- AC1 Totals for stars, lessons, categories, badges. AC2 Child selector for multiple children. AC3 Empty state for a child with no activity.

**US-21 View history** — As a parent, I want a log of recent activities. _(FR-D2)_

- AC1 Newest first, paginated, shows date, activity, category and stars.

**US-22 Practice suggestions** — As a parent, I want to know where my child may benefit from more practice. _(FR-D3)_

- AC1 Suggestions derive from visible rules and use neutral wording. AC2 A disclaimer states this is not an assessment of development. AC3 No suggestions shown when data is insufficient.

## Privacy (EPIC 12)

**US-23 Understand privacy** — As a parent, I want to read what data is collected before registering. _(FR-S2, FR-S3)_

- AC1 Privacy notice and terms are reachable from the registration page. AC2 Accepted version is stored with a timestamp.

**US-24 Export and erase** — As a parent, I want to download or delete my child's data. _(FR-D4, NFR-2)_

- AC1 Export returns JSON of profile, progress, attempts and rewards. AC2 Deletion removes all records and is verified by tests.

## Critical end-to-end journeys (MVP exit gate)

1. Parent registers. 2. Parent logs in. 3. Parent creates a child profile. 4. Child opens the learning dashboard. 5. Child completes an alphabet lesson. 6. Application records progress. 7. Child earns a reward. 8. Parent views the progress report. Plus edge cases: invalid inputs, duplicate email, expired session, cross-parent access, API errors.
