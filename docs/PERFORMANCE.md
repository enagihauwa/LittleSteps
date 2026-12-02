# Performance

Measured for TKT-079, 30 November 2026, against NFR-4 in [PRD.md](PRD.md).

**Read the numbers as indications, not guarantees.** Everything ran on one Windows development laptop (16 GB, little of it free, development servers also running) against a production build on `localhost`. Front-end timings moved by a second or more between runs of the same page. No real phone and no real network were used.

## Result

| Target (NFR-4)                                                | Result                                                      | Verdict               |
| ------------------------------------------------------------- | ----------------------------------------------------------- | --------------------- |
| API reads: p95 at most 300 ms                                 | 39 to 158 ms                                                | **Met**               |
| Child screens: LCP at most 2.5 s on a mid-range phone over 4G | 4.3 to 6.8 s (simulated)                                    | **Not met** (TKT-102) |
| Interaction response at most 100 ms                           | typically 104 to 184 ms, worst 360 ms (processor slowed 4×) | **Not met** (TKT-102) |
| JavaScript per child route at most 200 KB gzip                | 258 to 264 KB to start                                      | **Not met** (TKT-103) |

## How to measure again

Start the e2e servers, keep them, then run the scripts from the `e2e` folder:

```
E2E_KEEP_SERVERS=1 pnpm exec playwright test smoke -g "landing page" --project=chromium
node perf/js-size.mjs       # JavaScript per page
node perf/lighthouse.mjs    # LCP and friends (downloads Lighthouse 13.6.0 once, with pnpm dlx)
node perf/interaction.mjs   # tap to next paint
node perf/api-load.mjs      # API timings
node perf/db-plans.mjs      # the database's plans (needs the development PostgreSQL container)
pnpm stop-servers
```

## JavaScript per page

First visit, gzip. "Start" is what the page's HTML asks for; "all" adds code fetched afterwards, mostly the celebration player, loaded ahead so it is ready when a child finishes.

| Page           | Start KB      | All KB        |
| -------------- | ------------- | ------------- |
| Landing        | 193           | 193           |
| Log in         | 259           | 259           |
| Dashboard      | 258           | 258           |
| Children       | 270           | 270           |
| Child home     | 261           | 261           |
| Child category | 258           | 303           |
| Child lesson   | 264 (was 286) | 313 (was 331) |
| Child badges   | 259           | 259           |

What is in a child page: React and Next.js are roughly 150 to 160 KB of it, the animation library (framer-motion) 47 KB, validation and data fetching (zod, TanStack Query) about 39 KB. The 200 KB budget leaves little room above the framework.

**Done in this ticket:** each game's code (and the drag-and-drop library) is now loaded only when a lesson needs it.

## Lighthouse (mobile profile, simulated slow 4G and 4× slower processor)

| Page         | FCP          | LCP          | Total blocking time | Layout shift |
| ------------ | ------------ | ------------ | ------------------- | ------------ |
| Landing      | 0.8 to 0.9 s | 0.8 to 0.9 s | 600 to 1300 ms      | 0.000        |
| Child home   | 0.8 s        | 4.3 to 4.9 s | 1850 to 2340 ms     | 0.001        |
| Child lesson | 0.8 s        | 5.6 to 6.8 s | 1300 to 3200 ms     | 0.066        |

Why child screens are late: they are built in the browser. The phone downloads and runs the JavaScript, then asks for the child, then for the content, and only then draws the main heading or card. Without the simulated slow network and processor the same elements appear in about 1 s.

Splitting the game code did not measurably change the lesson's LCP: back to back, five runs each, 6.5 s (6.4 to 7.0) with it and 7.6 s (5.6 to 7.9) without; the ranges overlap. It first made the page shift more (0.103), fixed by holding the game's space while its code arrives (0.066, against 0.075 before).

## API

Ten requests at a time, 300 per endpoint, through the web app's proxy, for a child with 400 finished activities. No failures.

| Endpoint                          | p50 ms   | p95 ms     |
| --------------------------------- | -------- | ---------- |
| me, children                      | 24 to 29 | 39 to 45   |
| categories, lessons of a category | 54 to 61 | 76 to 81   |
| one lesson, one activity          | 36 to 37 | 53 to 57   |
| progress, rewards                 | 43 to 63 | 64 to 103  |
| dashboard summary                 | 86       | 158        |
| dashboard history, practice       | 64 to 78 | 115 to 125 |

"Expected load" is not defined anywhere; ten at once is an assumption for a small first release.

## Database

With 80,409 finished activities, 4,824 progress rows and 206 children, the queries for the dashboard, progress and categories use indexes on the two tables that grow with play (`ActivityAttempt`, `Progress`). The whole-table reads left are on small tables (content, rewards, and at this size `Child`). Each page's queries took under 5 ms in total, except one 48 ms reading for the practice ideas that did not repeat (the same query took 0.3 to 1 ms five times afterwards). No index was added.

The summary and practice queries read all of one child's finished attempts, so their cost grows with that child's history. Fine at hundreds; look again at many thousands.

## Not done

- No Lighthouse job in CI: timings on shared runners would be too noisy to fail a build on. The size and photosensitivity budgets enforced after a build belong to TKT-099.
- Memory use, frame rates, 3D and animation costs (TKT-099).
- Real devices and real networks. Try the child screens on the oldest phone or tablet available.
- Parent pages were measured for size only.

## Update: child screens show sooner (TKT-102, 1 December 2026)

The web server now fetches a child screen's first data itself and sends it with the page (child home, a category, a lesson and its first activity), what arrives is not faded in from nothing, and flashcards (which open every lesson) are drawn by the server and are in the main code again. Buttons that need the app wait, greyed, until it has started (about 1 s here, 2.7 s at worst in 40 loads with half of them slowed).

LCP, five runs each, same laptop. "Simulated" is Lighthouse's usual estimate; "throttled" really slows the network and processor (`PERF_THROTTLING=devtools`).

| Page         | Simulated, before | Simulated, after | Throttled, after |
| ------------ | ----------------- | ---------------- | ---------------- |
| Child home   | 5.3 s             | 0.8 s            | 3.1 s            |
| Child lesson | 6.2 s             | 0.8 s            | 2.8 s            |

**Against NFR-4:** met on the simulated test, **slightly missed when throttled for real** (target 2.5 s). Taps are **still over** 100 ms (flashcards about 90 ms, 104 at worst; child home about 190 ms). Total blocking time is unchanged: the JavaScript still has to run (TKT-103). Throttled figures were not taken before the change. No real phone was used.

A flicker was found and fixed on the way: with the flashcard code loaded separately, the card appeared, vanished and came back on a slow connection.

If the API is slow (over 2 s), down or refuses the session, the page loads as before and the browser asks for itself.

## Motion, size budgets and flashing (TKT-099, 2 December 2026)

### What is enforced on every browser-test run

| Check                                  | Rule                                                                                                                                                                                        | File                       |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| JavaScript size per first visit (gzip) | Public pages 270 KB, parent pages 300 KB, child pages 330 KB (these count code the page loads ahead, such as the celebration player)                                                        | `e2e/tests/budget.spec.ts` |
| Heavy code on the wrong pages          | The animation player and Three.js may not load on public or parent pages; Three.js never on a child page                                                                                    | same                       |
| Flashing                               | Recorded frames of a whole lesson, with the badge, in full motion and in calm mode: no more than 3 flashes in any second (a flash is a pair of opposite brightness changes of at least 10%) | `e2e/tests/flash.spec.ts`  |

Each check has a test that proves it fails when it should (an over-size page, and a screen deliberately strobed at about 12 times a second).

**These budgets are ceilings, not the NFR-4 target.** The target is 200 KB per child route; the pages are at 258 to 270 KB to start, so the target is not met (TKT-103). The ceilings stop it getting worse; lower them when TKT-103 lands. The ticket asked for a post-build script; the check runs against the built app in the browser tests instead, because which scripts a page loads is only known by loading it.

### Smoothness and memory (`node perf/frames.mjs`)

A lesson played to its badge, 390 px wide:

| Setting             | Frames per second | Worst frame | Frames over 100 ms | Memory |
| ------------------- | ----------------- | ----------- | ------------------ | ------ |
| Normal              | 60                | 17 ms       | 0                  | 8 MB   |
| Processor 4× slower | 58                | 83 ms       | 0                  | 8 MB   |

Good on this laptop. It does not stand in for an old phone.

### Reduced motion and calm mode

Already covered by `e2e/tests/motion.spec.ts` (TKT-077): five child screens must be pixel-identical a second apart with the device setting and with calm mode. The celebrations and the badge are the exception by design: they still fade in softly in calm mode, and appear without movement when motion is off. The flashing test above also runs in calm mode. **Not tested:** that every single animation obeys the setting, screen by screen; the check is on the settled screens and on brightness.

The largest single step in brightness seen in a lesson (the full-screen badge appearing) was about 0.3, once, not repeated: not a flash.

### Photosensitivity checklist (every animation and scene in the app)

| Animation                                                                                                                 | Result                                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Celebration pieces, star, star-burst, sparkles, mascot reactions, floating mascot, category backgrounds, page transitions | Reviewed in DESIGN_SYSTEM.md section 17; none flashes; the fastest repeat is under 2 a second                                                     |
| Badge reveal                                                                                                              | One spring pop (scale), then still; a soft fade in calm mode; covered by the recorded-frames test                                                 |
| Memory card flip, matching and sorting highlights, drag                                                                   | Movement of a card or a static glowing ring: no repeating brightness change (no `infinite` or `repeat` in the code outside the items listed here) |
| Loading skeletons (parent)                                                                                                | A slow fade between full and half strength, once every 2 seconds; calmed by reduced motion                                                        |
| Button spinner (parent)                                                                                                   | A rotation, not a brightness change                                                                                                               |
| 3D scenes                                                                                                                 | Only in the development gallery, which production does not serve; the 3D code never loads on a child screen (tested)                              |

A search of the code for `animate-`, `infinite`, `repeat:` and `@keyframes` found only the items above. Hint glows were read in the code, not recorded.

### What was not measured

Real old phones and tablets, a real slow network beyond Lighthouse's, battery use, and 3D scenes on a child screen (none exist). **Please try the child screens on the oldest device you have**, in both normal and calm mode, and tell me if anything stutters or looks too bright.
