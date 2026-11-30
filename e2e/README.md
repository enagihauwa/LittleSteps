# End-to-end tests

Real browsers (Playwright) against a **real API, web app and PostgreSQL database**. Nothing is mocked.

## How a run works

`global-setup.ts` does all of this, then the tests run, then it stops only what it started:

1. Checks ports **4810** (API) and **4910** (web) are free. If something is using them it stops with a message and **never stops anyone else's server**. (Development uses 4800 and 4900.)
2. Builds the shared package (a fresh checkout has none), then makes a **fresh database** `littlesteps_e2e` on the development PostgreSQL server (dropped and re-created every run; the name must end in `_e2e`, and the server must be this machine or CI), applies every migration and seeds the learning content.
3. Builds the API and starts it.
4. Builds the web app for that API and starts it. It is a **production build**, so the strict security headers (CSP) are really on.
5. Waits until both answer.

## Running

Needs `pnpm infra:up` (PostgreSQL on 5442 and Mailpit on 1125 and 8125), then:

```
pnpm install:browsers                     # once: Chromium and WebKit from Playwright
pnpm --filter @littlesteps/e2e e2e        # all four projects
pnpm --filter @littlesteps/e2e e2e:chromium
pnpm --filter @littlesteps/e2e report     # open the HTML report of the last run
```

A run builds the API and the web app, so it takes a few minutes. The tests are **not** part of `pnpm test`.

**If Playwright's browser download is slow or blocked**, run the Chromium projects in a browser you already have: `E2E_CHROMIUM_CHANNEL=msedge pnpm --filter @littlesteps/e2e e2e:chromium` (PowerShell: `$env:E2E_CHROMIUM_CHANNEL="msedge"`). The WebKit projects need the Playwright download (CI installs it).

**Faster while you write a test.** A normal run rebuilds both apps (a few minutes). To build and start the servers once and keep them for later runs:

```
E2E_KEEP_SERVERS=1 pnpm --filter @littlesteps/e2e e2e     # builds, starts and leaves the servers running
E2E_REUSE_SERVERS=1 pnpm --filter @littlesteps/e2e e2e    # runs in seconds against those servers
pnpm --filter @littlesteps/e2e stop-servers               # stops exactly the two it started
```

Kept servers use the same ports (4810 and 4910) and are stopped only by their recorded process ids. After changing the app, stop them and start again so they run the new code.

## Projects

| Project         | Browser engine | Viewport          |
| --------------- | -------------- | ----------------- |
| `chromium`      | Chromium       | Desktop Chrome    |
| `webkit`        | WebKit         | Desktop Safari    |
| `mobile-chrome` | Chromium       | Pixel 7 (phone)   |
| `mobile-safari` | WebKit         | iPhone 14 (phone) |

Playwright's WebKit is a stand-in for Safari, **not a real iPhone or iPad**: touch drag, speech and audio still need a check on a real device.

## Writing a test

Import `test` and `expect` from `../fixtures`, not from `@playwright/test`:

- `newParent`: a unique parent that is **not** registered or signed in (for registration and login tests; cleaned up afterwards).
- `parent`: a registered parent, **already signed in** in the browser, erased after the test.
- `child`: a child profile for `parent`.
- `fixtures/mailpit.ts`: `waitForEmail(address)`, `firstLink(email)` and `deleteEmails(address)` read the emails the app sent. Every test uses its own unique address, so tests never see each other's mail and can run in parallel.

Test passwords and addresses are fake (`@littlesteps.local`) and exist only for the throwaway database. Never put a real address or password in a test.

## The journey test

`tests/journey.spec.ts` is the main journey: register, log out, log in, add a child, open the dashboard, play the first alphabet lesson as the child (a flashcard, a picture quiz and a matching game: **dragged with the mouse on a desktop, tapped on a phone**), see three stars, earn the first-lesson badge, check the progress through the API as well as the screen, and read it all in the parent's progress report. It depends on the seeded lesson "Letters A to C": if that content changes, update the test with it.

## What the other specs cover (by feature)

| File                 | Scenarios                                                                                                                                                                                                  |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `auth.spec.ts`       | Taken email, invalid inputs, wrong password, the pause after five wrong tries (429), an expired access token renewed quietly, a session that cannot be renewed, password reset through Mailpit (once only) |
| `children.spec.ts`   | The limit of six children; another family's child cannot be opened, read, changed or deleted                                                                                                               |
| `child-area.spec.ts` | Server unreachable, the grown-ups gate, the break reminder, reduced motion, and **no browser console or security-policy errors** on twelve core pages                                                      |
| `games.spec.ts`      | Each of the eight game types finished by tap, keyboard and (where the game has it) mouse drag; `fixtures/games.ts` plays any seeded lesson using the API's data                                            |

The game tests play whole lessons and are marked slow: WebKit takes up to about a minute each. A full run of all four projects takes about 15 minutes. If the computer sleeps during a run, tests fail with impossible durations: run it again.

## Layout checks

`tests/layout.spec.ts` runs only in the `size-*` projects: 360×640, 390×844, 768×1024, 1024×768 and 1440×900 (Chromium with the window resized, touch below 1025 px wide; **not** real devices). On every screen: no sideways scrolling, no control off the screen or over another, nothing cut off above the top, no text box under 120 px, and child tap targets of at least 48 px. A picture of each screen is saved in `test-results/layout/<size>/`: look through them after a design change, because rules miss things that only look wrong.

Run them with `pnpm --filter @littlesteps/e2e e2e --project="size-*"`.

### By hand, on real devices

None of this has been done yet.

- [ ] A small phone and an older, slower tablet, held both ways.
- [ ] iPhone Safari: nothing hidden behind the address bar or the home indicator, and full-screen screens (badge, break reminder) scroll.
- [ ] The on-screen keyboard does not cover the field or button in sign-in, add child and delete dialogs.
- [ ] Text size set to the largest in the device settings.
- [ ] Drag and tap in matching, sorting and puzzle games with a child's fingers.

## When a test fails

Playwright keeps a **trace** (timeline, network, DOM snapshots), a **screenshot** and the HTML report in `test-results/` and `playwright-report/` (both ignored by git). Open a trace with `pnpm exec playwright show-trace <path>/trace.zip`. In CI they are uploaded as the `e2e-report` artifact.

## Settings (environment variables)

`E2E_API_PORT`, `E2E_WEB_PORT`, `E2E_KEEP_SERVERS`, `E2E_REUSE_SERVERS`, `E2E_ADMIN_DATABASE_URL`, `E2E_DATABASE_NAME`, `E2E_MAIL_SMTP_PORT`, `E2E_MAILPIT_URL`, `E2E_CHROMIUM_CHANNEL`, `E2E_SOUND`. The defaults match `docker-compose.yml`.

The test browsers are **silent** (the app's own "sound off" setting is switched on); set `E2E_SOUND=1` to hear a run.
