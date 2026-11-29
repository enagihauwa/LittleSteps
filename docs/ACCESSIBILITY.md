# Accessibility

Target (NFR-3): WCAG 2.2 AA for the parent area; the child area meets AA contrast, has large touch targets, works by keyboard, respects reduced motion and never relies on sound alone.

**This is not a conformance claim.** It records what was checked by machine and what was not checked at all. No person using a screen reader, switch or voice control has tried the app yet.

Audit: TKT-077, November 2026.

## What was checked, and how

| Check                                                                    | How                                                                                                                                                                                                                                             | Where                               |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Rules (names, roles, labels, landmarks, headings, contrast, target size) | axe-core in a real browser, WCAG 2.0, 2.1 and 2.2 A and AA plus best practice, with reduced motion on so nothing is measured mid-fade                                                                                                           | `e2e/tests/a11y.spec.ts`            |
| Keyboard only                                                            | Register, add a child, play a lesson (flashcards, picture quiz, matching), pass the grown-ups gate, open the report, log out and log in (Chromium only). Nothing clicked or focused by script; a visible focus ring is required at each control | `e2e/tests/keyboard.spec.ts`        |
| Reduced motion and calm mode                                             | Child screens must be pixel-identical a second apart once settled                                                                                                                                                                               | `e2e/tests/motion.spec.ts`          |
| Colour contrast of every allowed colour pair                             | Unit test over the design tokens, both themes                                                                                                                                                                                                   | `apps/web/styles/contrast-pairs.ts` |
| Every game by tap, keyboard and (where offered) mouse drag               | Browser tests                                                                                                                                                                                                                                   | `e2e/tests/games.spec.ts`           |

Both the scanner and the stillness check have a test that plants a fault, so a pass means something.

**Scanned:** landing, privacy, terms, log in, register, forgot and reset password, goodbye, not found, with form errors and a refused login; dashboard, children, settings, report, history, grown-ups gate and profile picker, empty and with data; add, edit, download and delete dialogs, account menu and phone navigation; child home, categories, badge shelf, server unreachable, each of the eight game types, badge reveal and lesson complete.

**Not scanned:** the developer gallery (not in production), the break reminder screen and the "Stop for now" path.

## Results

- **Full browser run** (Chromium and WebKit, desktop and phone, 29 November 2026): 179 passed, 8 skipped, 1 failed. The failure was the keyboard journey in WebKit, which does not stop on links with Tab (Safari behaves that way unless "tab to every item" is switched on); it is now skipped there. The keyboard journey was extended and rerun afterwards in Chromium only.
- **Scans:** 221 across the four projects, no violations of any impact (the planted-fault check aside).
- **Left for a person:** axe could not decide on some items, and nobody has reviewed them yet: text contrast over pictures or overlapping layers (badge art, flashcards, dialogs, account menu), and whether the names of picture-only buttons match what is shown (memory cards, puzzle pieces and places, "Hear" buttons in sorting, counting and flashcard cards).

## Found and fixed

| Finding                                                                                                                            | Why it matters                                                                                                                                               | Fix                                                                                         |
| ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| Badge cards had a label that replaced their visible text (serious)                                                                 | A screen reader never heard a badge's description or the "Keep playing to find this one!" hint; voice control could not use the words on screen (WCAG 2.5.3) | The name now comes from the visible text, with "Earned" added for screen readers            |
| "Download data" button was named "Download Mia's data" (serious)                                                                   | The spoken name did not contain the visible words (WCAG 2.5.3)                                                                                               | Now "Download data for Mia"                                                                 |
| Keyboard focus dropped to the top of the page after answering, matching, finishing flashcards and answering the grown-ups question | Keyboard and switch users had to Tab through the whole page again every time (WCAG 2.4.3)                                                                    | `useKeepFocus`: the lesson (or gate) takes the focus, and the next Tab continues from there |

No serious or critical violations remain in what was scanned.

## Known gaps

1. **No screen-reader check.** NVDA is not installed on the development machine, and VoiceOver and TalkBack need real devices. Announcements, reading order and how the games sound are unverified.
2. **Moving between pages leaves the focus at the top of the page** (after following a link or submitting a form). The skip link is the first Tab stop, but the new page's heading is not focused.
3. **Answer choices are one Tab stop moved with the arrow keys.** It works, but nothing on screen says so, and the group is not a pattern every screen reader announces as such. Try it with real users.
4. **Safari's keyboard use is unverified** (see Results). **The keyboard journey covers three game types.** The other five are completed in tests with Enter on each control, which does not prove Tab reaches them or that the focus is kept in the right place.
5. **Not tested:** 200% and 400% zoom and reflow, user text spacing, Windows high-contrast mode, real switch or voice control, real touch drag.
6. **Motion:** the stillness check judges settled screens. It does not judge the short fades both settings still allow, and covers a sample of child screens, not every game.
7. **3D scenes** are only in the developer gallery. If one is added to a real screen, check its keyboard control and text alternative there.
8. **Photosensitivity:** the per-animation review is in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md); measuring it properly is TKT-099.

## For a person to try

- [ ] With NVDA (Windows) or VoiceOver (Mac, iPhone): register, add a child, play one lesson of each game type, open the report.
- [ ] Is it clear which answer is selected, whether a try was right, and how many stars were earned?
- [ ] Browser zoom at 200% and 400% on the parent pages.
- [ ] On a real phone and tablet: tap and drag in the matching, sorting and puzzle games.

## Keeping it this way

Add new routes and dialogs to `a11y.spec.ts`. A control's accessible name must contain its visible words. A component that removes or disables the control just used needs `useKeepFocus` on a container that outlives it.
