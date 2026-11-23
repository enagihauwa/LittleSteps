# End-to-end tests

Real browsers (Playwright) against a **real API, web app and PostgreSQL database**. Nothing is mocked.

## How a run works

`global-setup.ts` does all of this, then the tests run, then it stops only what it started:

1. Checks ports **4810** (API) and **4910** (web) are free. If something is using them it stops with a message and **never stops anyone else's server**. (Development uses 4800 and 4900.)
2. Makes a **fresh database** `littlesteps_e2e` on the development PostgreSQL server (dropped and re-created every run; the name must end in `_e2e`, and the server must be this machine or CI), applies every migration and seeds the learning content.
3. Builds the shared package and the API and starts the API.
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

## When a test fails

Playwright keeps a **trace** (timeline, network, DOM snapshots), a **screenshot** and the HTML report in `test-results/` and `playwright-report/` (both ignored by git). Open a trace with `pnpm exec playwright show-trace <path>/trace.zip`. In CI they are uploaded as the `e2e-report` artifact.

## Settings (environment variables)

`E2E_API_PORT`, `E2E_WEB_PORT`, `E2E_ADMIN_DATABASE_URL`, `E2E_DATABASE_NAME`, `E2E_MAIL_SMTP_PORT`, `E2E_MAILPIT_URL`, `E2E_CHROMIUM_CHANNEL`. The defaults match `docker-compose.yml`.
