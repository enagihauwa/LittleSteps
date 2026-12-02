# Deployment

**Status: PROPOSED (TKT-082, 30 November 2026). Nothing is deployed and no account has been created.** The owner has asked for free platforms for now.

## What a free setup is for

A **demonstration with made-up families**. It is not fit for real families: see "Not ready for real families" below.

## Recommendation

| Part                            | Provider (free plan)      | Region             | Why                                                          | Limits to know                                                                                                                            |
| ------------------------------- | ------------------------- | ------------------ | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Web app (Next.js)               | Vercel Hobby              | Frankfurt (`fra1`) | Made for Next.js; HTTPS included                             | **Personal, non-commercial use only.** Not for paid or business work                                                                      |
| API (NestJS)                    | Render free web service   | Frankfurt          | Runs a normal Node server                                    | Sleeps after 15 minutes idle, about 1 minute to wake; 512 MB, 0.1 CPU; **blocks mail ports 25, 465, 587**; Render says not for production |
| Database                        | Neon free                 | AWS Frankfurt      | Does not expire (Render's free database does, after 30 days) | 1 GB; sleeps after 5 minutes idle; backup and restore on the free plan not yet checked                                                    |
| Password-reset email (optional) | Brevo free, port **2525** | Brevo's            | Free relay on a port Render does not block                   | 300 a day; account approval and a verified sender needed; adds a Brevo footer                                                             |

Frankfurt is the closest Render region to Nigeria, and keeping all parts there avoids slow round trips between them. Delay from Nigeria has **not** been measured.

**Alternatives considered:** Render for everything (its free database expires); hosting the web app on Render too (two sleeping servers, so a slower first visit; the choice if Vercel's non-commercial rule is a problem).

**These facts come mostly from third-party summaries read on 30 November 2026.** Confirm each on the provider's own pages when creating the account.

## How the parts connect

The browser talks only to the web app. The web app forwards `/api/*` to the API (`API_PROXY_TARGET`, fixed **at build time** for forwarding, and **also needed while running**: the server fetches child screens' data from it, TKT-102), so cookies stay first-party and no cross-origin setup is needed. No cookie domain is set. No custom domain: the free `*.vercel.app` and `*.onrender.com` addresses come with HTTPS.

## Settings

Never commit any of these values. Enter them in each provider's settings page.

### API (Render)

| Name                         | Value                                            |
| ---------------------------- | ------------------------------------------------ |
| `NODE_ENV`                   | `production`                                     |
| `NODE_VERSION`               | `24`                                             |
| `DATABASE_URL`               | Neon's connection string, with `sslmode=require` |
| `JWT_ACCESS_SECRET`          | New random value (below)                         |
| `COOKIE_SECURE`              | `true`                                           |
| `WEB_BASE_URL`               | The Vercel address, `https://…`                  |
| `TRUST_PROXY`                | `0` (see F-01)                                   |
| `MAIL_HOST`, `MAIL_PORT`     | `smtp-relay.brevo.com`, `2525`                   |
| `MAIL_USER`, `MAIL_PASSWORD` | Brevo SMTP login and SMTP key                    |
| `MAIL_FROM`                  | The verified sender                              |
| `LOG_LEVEL`                  | `info`                                           |

`RATE_LIMIT_SCALE` and `SEED_DEMO_PASSWORD` must **not** be set: the API refuses to start in production with them. Render sets `PORT`. Without Brevo, set `MAIL_HOST` to any name and port: the app runs, but reset emails are not delivered.

Make the secret on your own computer, and paste it straight into Render:

```
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

### Web (Vercel)

| Name                           | Value                                          |
| ------------------------------ | ---------------------------------------------- |
| `API_PROXY_TARGET`             | The Render address, `https://….onrender.com`   |
| `NEXT_PUBLIC_HOSTING_LOCATION` | `Germany (European Union)`                     |
| `NEXT_PUBLIC_CONTACT_EMAIL`    | A real mailbox you read (it is shown publicly) |

### Build commands (not yet tried on either provider)

- **Render build:** `pnpm install --frozen-lockfile --prod=false && pnpm --filter @littlesteps/shared build && pnpm --filter @littlesteps/api build && pnpm db:migrate:deploy && pnpm db:seed`
- **Render start:** `node apps/api/dist/main.js`; health check path `/api/v1/health`
- **Vercel:** root directory `apps/web`; build command `cd ../.. && pnpm --filter @littlesteps/shared build && pnpm --filter @littlesteps/web build`

## Showing it to someone

Open the site a few minutes beforehand and log in once. The first request after a quiet spell wakes the API and the database, and the app gives up on a request after 15 seconds, so a cold visit can show an error.

## Not ready for real families

1. All visitors share one rate limit (SECURITY_REVIEW.md F-01): 10 logins and 5 registrations a minute for everyone together. Enough for a demonstration.
2. No legal review; the privacy notice is a draft.
3. Data would be stored outside Nigeria (DPIA question Q6), with Vercel, Render, Neon and Brevo as processors with no agreement reviewed.
4. No tested backups or restore (TKT-084); no monitoring (TKT-087).
5. Child screens are slow (TKT-102), before any server wake-up.

## Review checklist

- [ ] Owner approves the providers and region.
- [ ] Vercel's non-commercial rule fits the purpose.
- [ ] Each limit confirmed on the provider's own page.
- [ ] No secret in the repository (CI secret scan green).

## Step by step (all free; no card should be needed)

Do these in order. **Never paste a password or connection string into a chat or a file in the repository:** type them only into the provider's own page.

1. **Neon (the database).** Sign in with GitHub at neon.com, create a project named `littlesteps`, region **Europe (Frankfurt)**. Copy the **connection string** (it ends with `?sslmode=require`) and keep it to hand.
2. **Render (the API).** Sign in with GitHub at render.com and allow it to read the `LittleSteps` repository. New, **Blueprint**, pick the repository. When asked, enter `DATABASE_URL` (the Neon string) and `WEB_BASE_URL` (a placeholder such as `https://littlesteps.vercel.app` for now). The first build also creates the tables and loads the lessons. Note the address Render gives (`https://littlesteps-api-….onrender.com`) and check that `/api/v1/health` on it answers `{"status":"ok"}`.
3. **Vercel (the website).** Sign in with GitHub at vercel.com, **Add New, Project**, pick the repository. Set **Root Directory** to `apps/web`, **Build Command** to `cd ../.. && pnpm --filter @littlesteps/shared build && pnpm --filter @littlesteps/web build`, **Install Command** to `cd ../.. && pnpm install --frozen-lockfile`, and add `API_PROXY_TARGET` (the Render address) and `NEXT_PUBLIC_HOSTING_LOCATION` (`Germany (European Union)`). Deploy, and note the address Vercel gives.
4. **Back on Render:** set `WEB_BASE_URL` to the real Vercel address and let it redeploy. (Needed for password-reset links; without it they point at the wrong place.)
5. **Try it:** register with made-up details, add a child, play a lesson, open the dashboard, from a phone as well as a computer.

Render's `render.yaml` in the repository holds the build and start commands and the fixed settings (the secret `JWT_ACCESS_SECRET` is generated by Render, never stored here).

**Already checked locally:** the API starts in production mode with these settings, answers its health check, hides its interactive docs and sets the security headers. **Not yet tried:** every step above on the real providers; expect a snag or two, and tell me the exact message you see.
