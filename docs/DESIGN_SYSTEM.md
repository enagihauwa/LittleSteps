# LittleSteps — Design System

Status: **Tokens FINAL and implemented (TKT-014); child components implemented (TKT-015)**; parent components follow in TKT-016.

Two deliberately distinct treatments share one token foundation:

|             | Child (`(child)` routes)                               | Parent (`(parent)`, `(auth)`, `(marketing)`) |
| ----------- | ------------------------------------------------------ | -------------------------------------------- |
| Feel        | Playful, bold, rounded, illustrated                    | Calm, clean, trustworthy, compact            |
| Text        | Minimal; icons and audio first                         | Normal reading text                          |
| Targets     | ≥ 64 px (min 48 px)                                    | ≥ 44 px (WCAG 2.2 target size ≥ 24 px)       |
| Motion      | Bouncy, celebratory (reduced-motion aware)             | Subtle transitions only                      |
| Not allowed | Admin tables, dense forms, small print, external links | Cartoon-heavy chrome                         |

## 1. Brand direction

Friendly, curious, warm. Mascot: a small round creature ("Pip") used for guidance, encouragement and empty states (original SVG, TKT-015/019). Voice: short, positive, never negative ("Try again!" not "Wrong").

## 2. Colour tokens (final, TKT-014)

Single source of truth: `apps/web/styles/tokens.css`. These are the **final** values. The draft palette in the first version of this document did not all pass: the berry `#E0509B` gave only 3.6:1 with white text or 4.1:1 with dark text, so it was darkened to `#C2307F`; white text on green fails (2.7:1), so green fills carry dark text; and a focus ring placed directly on a blue fill fails (1.4:1), so the ring is drawn with a gap and measured against the page.

| Palette token                                 | Hex                                   | Use                                                                      |
| --------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------ |
| `cloud-0`                                     | #FFFFFF                               | Surfaces, text on dark fills                                             |
| `sky-100`                                     | #EAF4FF                               | Child page background                                                    |
| `ink-100` / `ink-300` / `ink-600` / `ink-900` | #F3F4F6 / #D1D5DB / #4B5563 / #1F2937 | Parent page background / decorative borders / muted text, borders / text |
| `primary-100` / `500` / `600` / `700`         | #DCEBFF / #2F6FE4 / #2563D6 / #1B4DB3 | Brand actions (child 500, parent 600), links (700)                       |
| `secondary-100` / `500` / `700`               | #FFE9D6 / #FF8A3D / #A63F00           | Gentle "try again" hints, accents, colours and shapes category           |
| `sun-100` / `400` / `700`                     | #FFF5CC / #FFCF33 / #7A5600           | Stars, rewards, objects category                                         |
| `leaf-100` / `500` / `700`                    | #DDF5E6 / #3CB371 / #1F7A47           | Success, animals category                                                |
| `berry-100` / `500` / `700`                   | #FCE1EE / #C2307F / #A8236B           | Alphabet category                                                        |
| `red-100` / `600`                             | #FDE8E8 / #B42318                     | **Parent area only**: errors and destructive actions                     |
| `focus`                                       | #1D4ED8                               | Keyboard focus ring (3 px, with a gap)                                   |

Only these colours exist: Tailwind's default palette, type sizes, radii, shadows and fonts are removed (`--color-*: initial` and friends), so `bg-red-500` or `text-xl` simply do not compile.

### Roles, not colours

Components never use palette colours directly. They use **role** utilities that resolve through the nearest `data-theme` wrapper (`parent` is the default; child routes use `data-theme="child"`):

| Role utility                                                                               | Meaning                                                            |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| `bg-page`, `bg-surface`, `text-fg`, `text-fg-muted`, `text-link`                           | Page, card, body text, secondary text, links                       |
| `bg-brand` + `text-on-brand`                                                               | Main action fill and its label                                     |
| `bg-success`/`text-on-success`, `bg-hint`/`text-on-hint`                                   | Positive message, gentle hint message                              |
| `bg-danger`/`text-on-danger`, `bg-danger-solid`/`text-on-danger-solid`                     | Error message, destructive button (soft orange in the child theme) |
| `bg-cat-alphabet` + `text-on-cat-alphabet` (and numbers, colours-shapes, animals, objects) | Category tile fill and its label                                   |
| `border-border`, `border-border-strong`, `ring-focus`                                      | Decorative border, control border (3:1), focus ring                |
| `rounded-control`, `rounded-card`, `shadow-card`                                           | Corner radius and shadow that differ per theme                     |
| `font-body`, `font-heading`, `min-h-touch` / `min-w-touch`                                 | Typeface and minimum target size that differ per theme             |

**Rule: no raw colour values outside `tokens.css`.** A test scans the web source for hex and `rgb()/hsl()/oklch()` literals and fails on any (including Tailwind arbitrary values such as `bg-[#fff]`).

Two more roles were added in TKT-015 for buttons: `bg-accent` + `text-on-accent` (orange fill, dark label) and `bg-positive` + `text-on-positive` (green fill, dark label); both are contrast-checked in both themes.

### Child safety in the tokens

CSS custom properties inherit, so the parent theme's red "danger" roles would leak into child screens. The child theme therefore **remaps** the danger roles to the soft orange hint colours, and a test fails if any child-theme role resolves through the red palette. Failure in the child UI is a gentle orange wiggle plus "Try again", never red.

### Contrast (WCAG 2.2 AA), verified by tests

Every foreground/background combination the design system allows is declared in `styles/contrast-pairs.ts` and checked against the real values in both themes (normal text 4.5:1; focus ring and control borders 3:1). Ratios as of TKT-016 (generated from the token file, no failures):

| Combination                       | Role pair                                               | Needs | Parent     | Child      |
| --------------------------------- | ------------------------------------------------------- | ----- | ---------- | ---------- |
| text on page                      | `--t-fg` on `--t-page`                                  | 4.5:1 | 13.34 pass | 13.20 pass |
| text on surface                   | `--t-fg` on `--t-surface`                               | 4.5:1 | 14.68 pass | 14.68 pass |
| muted text on page                | `--t-fg-muted` on `--t-page`                            | 4.5:1 | 6.87 pass  | 6.80 pass  |
| muted text on surface             | `--t-fg-muted` on `--t-surface`                         | 4.5:1 | 7.56 pass  | 7.56 pass  |
| link on page                      | `--t-link` on `--t-page`                                | 4.5:1 | 6.92 pass  | 6.84 pass  |
| link on surface                   | `--t-link` on `--t-surface`                             | 4.5:1 | 7.61 pass  | 7.61 pass  |
| text on brand fill                | `--t-on-brand` on `--t-brand`                           | 4.5:1 | 5.48 pass  | 4.65 pass  |
| text on accent fill               | `--t-on-accent` on `--t-accent`                         | 4.5:1 | 6.26 pass  | 6.26 pass  |
| text on positive fill             | `--t-on-positive` on `--t-positive`                     | 4.5:1 | 5.51 pass  | 5.51 pass  |
| text on danger fill               | `--t-on-danger-solid` on `--t-danger-solid`             | 4.5:1 | 6.57 pass  | 6.30 pass  |
| success message                   | `--t-success-fg` on `--t-success-bg`                    | 4.5:1 | 4.65 pass  | 4.65 pass  |
| hint message                      | `--t-hint-fg` on `--t-hint-bg`                          | 4.5:1 | 5.37 pass  | 5.37 pass  |
| error message                     | `--t-danger-fg` on `--t-danger-bg`                      | 4.5:1 | 5.60 pass  | 5.37 pass  |
| error text on surface             | `--t-danger-fg` on `--t-surface`                        | 4.5:1 | 6.57 pass  | 6.30 pass  |
| focus ring on page                | `--color-focus` on `--t-page`                           | 3:1   | 6.09 pass  | 6.03 pass  |
| focus ring on surface             | `--color-focus` on `--t-surface`                        | 3:1   | 6.70 pass  | 6.70 pass  |
| control border on surface         | `--t-border-strong` on `--t-surface`                    | 3:1   | 7.56 pass  | 7.56 pass  |
| control border on page            | `--t-border-strong` on `--t-page`                       | 3:1   | 6.87 pass  | 6.80 pass  |
| error text on page                | `--t-danger-fg` on `--t-page`                           | 4.5:1 | 5.97 pass  | 5.67 pass  |
| invalid control border on surface | `--t-danger-solid` on `--t-surface`                     | 3:1   | 6.57 pass  | 6.30 pass  |
| invalid control border on page    | `--t-danger-solid` on `--t-page`                        | 3:1   | 5.97 pass  | 5.67 pass  |
| selected tab indicator on page    | `--t-brand` on `--t-page`                               | 3:1   | 4.98 pass  | 4.18 pass  |
| selected tab indicator on surface | `--t-brand` on `--t-surface`                            | 3:1   | 5.48 pass  | 4.65 pass  |
| alphabet category label           | `--t-on-cat-alphabet` on `--t-cat-alphabet`             | 4.5:1 | 5.22 pass  | 5.22 pass  |
| numbers category label            | `--t-on-cat-numbers` on `--t-cat-numbers`               | 4.5:1 | 4.65 pass  | 4.65 pass  |
| colours-shapes category label     | `--t-on-cat-colours-shapes` on `--t-cat-colours-shapes` | 4.5:1 | 6.26 pass  | 6.26 pass  |
| animals category label            | `--t-on-cat-animals` on `--t-cat-animals`               | 4.5:1 | 5.51 pass  | 5.51 pass  |
| objects category label            | `--t-on-cat-objects` on `--t-cat-objects`               | 4.5:1 | 9.94 pass  | 9.94 pass  |

To allow a new combination, add it to `contrast-pairs.ts`; it must pass. Large display text is held to the same 4.5:1 for simplicity.

Dark mode: not in MVP for child UI; parent UI honours `prefers-color-scheme` in a later ticket if time allows.

## 3. Typography (final, TKT-014)

Fonts are **self-hosted from npm packages** (`@fontsource-variable/*`, `@fontsource/andika`; SIL Open Font License 1.1, see `docs/ASSET_LICENSES.md`) and imported in `app/globals.css`. Nothing is fetched from Google or any external origin, at build or at runtime (a test checks this). Browsers download only the Latin subset that English text needs.

| Role            | Family (CSS name)              | Where                                                    | Latin file size  |
| --------------- | ------------------------------ | -------------------------------------------------------- | ---------------- |
| Parent text     | Inter (`Inter Variable`)       | `font-ui`: marketing, auth, parent area                  | 48 KB            |
| Child text      | Nunito (`Nunito Variable`)     | `font-kid`: child body text                              | 40 KB            |
| Child headings  | Baloo 2 (`Baloo 2 Variable`)   | `font-kid-display`: child headings, big numbers          | 36 KB            |
| Letter learning | Andika (`Andika`, 400 and 700) | `font-letters`: letter cards (early-reader letter forms) | 20 KB per weight |

A parent page therefore loads about 48 KB of font; a child page about 76 KB (plus Andika on letter screens).

Type scales (rem, utilities `text-ui-*` and `text-kid-*`, each with a paired line height):

- Parent: `ui-sm` 0.875 · `ui-base` 1 · `ui-lg` 1.125 · `ui-xl` 1.5 · `ui-2xl` 2
- Child: `kid-body` 1.25 · `kid-title` 1.75 · `kid-heading` 2.5 · `kid-display` 4 · `kid-letter` 8 · `kid-letter-xl` 12

## 4. Spacing, radius, shadows, targets, breakpoints (final, TKT-014)

- Spacing: Tailwind's 4 px base scale. Child layouts use generous gaps (≥ 16 px between targets).
- Radius: `sm` 8, `md` 16, `lg` 24, `xl` 32, `full`. Role utilities: `rounded-control` is `md` (parent) or `xl` (child); `rounded-card` is `md` or `lg`.
- Shadows: `shadow-card` is the subtle `ui-sm` (parent) or the chunky "pillow" (child). Also available: `shadow-ui-md`, `shadow-pillow-pressed`.
- Touch targets: `min-h-touch` / `min-w-touch` are 44 px (parent) and 64 px (child); a test checks the child theme is ≥ 64 px.
- Breakpoints: `xs` 360, `sm` 640, `lg` 1024, `2xl` 1440 px (Tailwind's `md` 768 and `xl` 1280 also exist).
- Motion tokens (CSS only for now): `--duration-press` 150 ms, `--duration-feedback` 250 ms, `--duration-celebrate` 1800 ms, `--ease-bounce`. The reduced-motion hook arrives in TKT-018.

## 5. Components (reusable, one implementation each)

Child (`components/ui-child`): `BigButton`, `IconButton`, `TileCard` (category/lesson), `StarMeter`, `ProgressDots`, `AudioButton`, `Mascot`, `CelebrationOverlay`, `GateButton` (press-and-hold), `ActivityFrame`.
Parent (`components/ui-parent`): `Button`, `TextField`, `PasswordField`, `Select`, `Checkbox`, `Alert`, `Card`, `Badge`, `Table`, `Dialog`, `Tabs`, `EmptyState`, `Skeleton`.
Shared: `Icon`, `Illustration`, `VisuallyHidden`, `SkipLink`, `ErrorState`.

Every component: typed props, keyboard operable, visible focus, labelled for assistive tech, covered by a Vitest/RTL test, and shown in the dev component gallery (TKT-021).

## 6. Iconography and illustration

- Icons: single in-repo SVG set (outline, 2 px stroke, rounded caps) for parent UI; filled, colourful icons for child UI. No icon CDN.
- Illustrations: original SVG, flat shapes with soft shading, thick friendly outlines, consistent palette, no text baked into images, alt text provided via content data.
- Media keys map to files via an asset manifest (see ARCHITECTURE §8).

## 7. Animation principles

1. Motion confirms actions (tap → squish, success → bounce/confetti) and never blocks interaction.
2. Short: 150–400 ms for feedback; celebrations ≤ 2 s.
3. Respect `prefers-reduced-motion` and an in-app "calm mode": replace movement with fades/static emphasis.
4. No flashing > 3 times per second; no looping animation that cannot be paused beyond 5 s.
5. One shared `useMotionPreference` hook and shared variants.

## 8. Accessibility rules

Semantic HTML first; ARIA only where needed; focus order follows visual order; `aria-live` for feedback messages; all images have `alt` (decorative = empty); audio always paired with visible text/icon; hit areas never overlap; drag-and-drop always has tap-to-select and keyboard alternatives; colour is never the only cue; language attribute set; page titles unique per route.

## 9. Responsive rules

Mobile-first. Breakpoints: 360 (small phone), 640, 1024, 1440. Child layouts: portrait phone → single column tiles; tablet landscape (primary target) → grid of 3–4 large tiles. Safe-area insets respected. Pinch-zoom is not disabled.

## 10. Layout and navigation

- Child: persistent "Home" and "Back" buttons, no hidden gestures, a small parent-gate "grown-ups" icon.
- Parent: top bar (logo, child selector, account menu), left nav on desktop collapsing to bottom/hamburger on mobile.

## 11. Motion and accessibility utilities (implemented in TKT-018)

### Reduced motion: system setting OR in-app calm mode

- `useMotionPreference()` (`hooks/`) returns `{ reduced, systemReduced, calmMode, setCalmMode }`. **`reduced` is true if either source is on.** The system setting is the device's "reduce motion"; calm mode is an in-app switch stored on this device (`localStorage` key `ls.calmMode`; blocked storage is handled, the choice then lasts for the page view). The calm-mode switch itself arrives with the parent settings page (TKT-031) and the child "grown-ups" area (TKT-034); it calls `setCalmMode`.
- `MotionProvider` (root layout) applies it everywhere: Framer Motion's `MotionConfig` is `"user"` normally and `"always"` in calm mode, and `<html data-motion="reduced|full">` lets plain CSS follow calm mode. The system setting is also handled in CSS by a `prefers-reduced-motion` media query, so it works before JavaScript loads. The calm-mode choice applies right after hydration (a very brief moment of full motion is possible on first paint).
- **Shared animations** live in `lib/motion-variants.ts` and are used through `useMotionVariants(name)`. Each has a full and a calm form with states `rest` and `play`:

| Name        | Full form                                          | Calm form (opacity only)  | Duration (full / calm) |
| ----------- | -------------------------------------------------- | ------------------------- | ---------------------- |
| `enter`     | fade in + rise 16 px                               | fade in                   | 0.25 s / 0.2 s         |
| `bounce`    | hop and squash (positive feedback)                 | one gentle dim-and-return | 0.4 s / 0.6 s          |
| `wiggle`    | soft side-to-side shake ("try again", never harsh) | one gentle dim-and-return | 0.4 s / 0.6 s          |
| `celebrate` | scale up with a little tilt (stars, badges)        | one gentle dim-and-return | 1.2 s / 0.9 s          |

Tests enforce: calm forms use **no** translation, scale or rotation; feedback ≤ 0.4 s; celebrations ≤ the 1.8 s token; calm dim-and-return flashes ≤ 3 per second.

### Keyboard focus

Every interactive element gets a default 3 px focus ring in the `focus` token colour with a 3 px gap (so contrast is measured against the page, 6:1 or better). Use `focus-ring` for custom focusable elements and `focus-ring-inset` where an outer ring would be clipped. **Never remove an outline**; a test fails on any `outline: none` other than the programmatic-focus rule for `tabindex="-1"` targets.

### Skip link, hidden text, announcements

- `SkipLink` (root layout) is the first Tab stop and moves focus into the page. **Every page must wrap its content in `<main id="main-content">`**; a test fails if a `page.tsx` does not.
- `VisuallyHidden` gives icon-only controls a text name. It is `sr-only` (clipped), never `display: none`.
- `useAnnounce()` sends a message to screen readers through two always-present live regions: `announce("Saved")` (polite, the default) or `announce("Could not save", "assertive")` for urgent errors only. Repeating the same message is announced again; messages disappear after 6 s. Announce results of actions, not every keystroke. Using it outside the provider throws, so the feature cannot silently vanish.

### Verified in a real browser

Headless Microsoft Edge, driven over the DevTools protocol against the production build: Tab reaches the skip link (visible, fixed, solid 3 px outline); Enter moves focus to `<main id="main-content">`; with the OS reduce-motion setting emulated, `data-motion` becomes `reduced` and a 1 s transition computes to 0.00001 s; calm mode alone (stored in `localStorage`) does the same. Not yet verified: Safari and Firefox, and real screen readers (NVDA, VoiceOver); live regions were checked structurally, not by listening.

## 12. Child components (implemented in TKT-015)

All live in `apps/web/components/ui-child` (import from `@/components/ui-child`) and are shown in the development-only gallery at **http://localhost:4900/dev/gallery** (returns 404 in production). They style only with the role utilities from section 2, use the child 64 px target token, and are covered by tests.

| Component      | What it is                                                                                                                                                                               | Key rules                                                                                                                                                                                                                                                   |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BigButton`    | The main button. Variants `primary`, `accent`, `positive`, `quiet`; sizes `md` (64 px) and `lg` (80 px); optional decorative `icon`.                                                     | Text buttons are named by their text. **Icon-only buttons require a `label`** (enforced by the types; no label means a compile error). Default `type="button"`. Press squashes the button; in calm/reduced motion it only dims. Disabled gives no feedback. |
| `TileCard`     | A big tappable card for a category or lesson. Renders a real **link** (`href`) or a real **button** (`onClick`), never both. Tones: the five categories and `neutral`. Optional `stars`. | At least 160 px tall and 64 px wide. The picture is decorative. The accessible name is the title plus the star count ("Alphabet 3 of 3 stars").                                                                                                             |
| `StarMeter`    | 0 to 3 stars, sizes sm/md/lg, optional pop-in `animate`.                                                                                                                                 | One image with a text alternative ("2 of 3 stars"). Earned stars are filled **and** outlined; empty stars are outlines only, so it never relies on colour. Any input is clamped to 0–3.                                                                     |
| `ProgressDots` | Position in a lesson.                                                                                                                                                                    | Announced as one progress bar ("Activity 2 of 5"). Done = solid, current = big with a ring, upcoming = hollow. Counts are clamped to 1–20. Not interactive.                                                                                                 |
| `Mascot` (Pip) | Original SVG character; expressions `happy`, `cheer`, `thinking`, `sleepy`; sizes sm/md/lg.                                                                                              | Decorative by default (hidden from assistive technology). Pass `label` only if the picture itself carries meaning. Drawn from palette colours with a dark outline; contains no text.                                                                        |

**Writing accessible names:** an accessible name is built by joining the text of the parts. Inline parts join **without a space** ("Alphabet2 of 3 stars"), so put an explicit `{" "}` between a title and any following part. A test and a Chrome accessibility-tree check cover this.

**Verified in a real browser** (headless Edge, development server): all 17 interactive controls are at least 64 px in both directions and have names; a real press gives `matrix(0.94, 0, 0, 0.94, 0, 3)` (squash) normally and `transform: none; opacity: 0.8` under reduced motion or calm mode; Tab shows a 3 px focus ring; Enter and Space activate buttons; no horizontal scroll at 390 px.

## 13. Parent components (implemented in TKT-016)

All live in `apps/web/components/ui-parent` (import from `@/components/ui-parent`) and appear in the development-only gallery at **http://localhost:4900/dev/gallery**, below the child section. Parent screens are compact and calm: controls are at least 44 px tall (`min-h-touch-parent`), text is Inter, and colours come only from role utilities.

| Component                                          | What it is                                                                 | Key rules                                                                                                                                                                                                                                                                                                                                                                                                        |
| -------------------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`                                           | Variants `primary`, `secondary`, `danger`, `ghost` (a link-styled button). | `loading` uses `aria-disabled` and `aria-busy`, blocks clicks and form submission itself and keeps keyboard focus (a `disabled` button would drop focus mid-submit). Default `type="button"`.                                                                                                                                                                                                                    |
| `TextField`, `PasswordField`, `Select`, `Checkbox` | Labelled form controls.                                                    | Label, hint and error are tied to the control with `for`, `aria-describedby` and `aria-invalid`. Required fields show a visible `*` and a hidden "(required)". Errors use `role="alert"`. The password show/hide control is a sliding switch (`role="switch"`) under the field; it keeps the stable name "Show password" and flips `aria-checked`, so it is not announced twice. The checkbox row is 44 px tall. |
| `Alert`                                            | `danger` (`role="alert"`), `success` and `hint` (`role="status"`).         | Each kind has its own icon, so meaning never depends on colour. Optional "Dismiss".                                                                                                                                                                                                                                                                                                                              |
| `Card`, `Badge`, `EmptyState`, `Skeleton`          | Layout and status pieces.                                                  | `Card` is a section named by its heading (`headingLevel` is a prop). `SkeletonGroup` is one `role="status"` with `aria-busy`.                                                                                                                                                                                                                                                                                    |
| `DataTable`                                        | Typed table with a **required** caption.                                   | Column headers have `scope`, optional row header column, a keyboard-focusable labelled scroll region for narrow screens, and an empty message.                                                                                                                                                                                                                                                                   |
| `Tabs`                                             | WAI-ARIA tabs.                                                             | One tab stop (roving tabindex), Left/Right wrap, Home/End, selection follows focus. Controlled or uncontrolled.                                                                                                                                                                                                                                                                                                  |
| `Dialog`                                           | Modal on the native `<dialog>` element.                                    | Opens with `showModal()`, so the background is inert. Esc, the close button and a backdrop click close it; focus returns to the opener. Children render only while open. Use `autoFocus` to put initial focus on the safe choice (Cancel). Page scroll is locked while open.                                                                                                                                     |

**Forms:** `useZodForm(schema)` (react-hook-form with a small zod resolver in `lib/zod-resolver.ts`) validates with the same `@littlesteps/shared` schemas the API uses. It shows the first message per field, validates on blur ("onTouched") and focuses the first invalid field on submit. The shared schemas now carry human messages ("Enter a nickname", "Choose an age group"), never library defaults.

**Writing the required-field label:** the label text and the hidden "(required)" are joined with an explicit space (`{" "}`), otherwise the name reads "Nickname(required)". A test and the Chrome accessibility tree check it.

**Dialog focus note:** with a native modal dialog, Tab from the last control goes to the browser's own UI (in headless Chrome it passed through the first element of the document) before returning into the dialog. Background controls cannot be focused or clicked while it is open. This is the platform's behaviour and I kept it rather than adding a hand-made focus trap. Not tested in Safari or Firefox.

**Verified in a real browser** (headless Edge, development server): 18 controls, none under 44 px; empty submit shows four human messages and focuses the first invalid field; the nickname's accessible name is "Nickname (required)" with its hint and error as description; the dialog is modal, focuses Cancel, closes on Esc and backdrop, restores focus and unlocks scrolling; tabs behave per the pattern; the table at 390 px wide scrolls inside its own region and the page does not overflow.

## 14. Layout shells and navigation (implemented in TKT-017)

Each route group's `layout.tsx` wraps its pages in a **shell** from `apps/web/components/shell`. Shells draw the frame (header, navigation, footer); **pages still provide their own `<main id="main-content">`**, which is the skip link's target and is checked by `app/skip-link-target.test.ts`. All in-app paths live in `lib/routes.ts`.

| Shell            | Used for                                     | What it contains                                                                                                                                                                             |
| ---------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MarketingShell` | `/`, later privacy and terms                 | Logo, "Log in" and "Create account" links, footer with Privacy.                                                                                                                              |
| `AuthShell`      | `/login`, `/register`, later password reset  | Logo and a centred column.                                                                                                                                                                   |
| `ParentShell`    | `/dashboard` and the rest of the parent area | Top bar (logo, **child-selector slot**, account menu), main navigation as a left column from 768 px and a "Menu" disclosure below that. Current page has `aria-current="page"`.              |
| `ChildShell`     | `/play` and below                            | Home, Back and a quiet "Grown-ups" door (to the parent gate, TKT-034). All 64 px or larger, with text names. No account details, no external links. Back goes Home when there is no history. |

**Parent menu details:** the phone menu is open only for the page it was opened on, so navigating closes it, and tapping a link closes it. The account menu is a disclosure button: Esc closes it and returns focus to the button; clicking or tabbing away closes it. Sign-out is added with route protection (TKT-029).

**Status pages:** `app/not-found.tsx` and `app/error.tsx` use the parent theme; `app/(child)/not-found.tsx` and `app/(child)/error.tsx` use bigger, simpler wording and keep the child header (so Home and Back remain). None shows technical details. `StatusMessage` is the shared layout.

**Titles and icon:** every page sets `metadata.title` (the root template adds "| LittleSteps"; the landing page sets its own); `app/page-titles.test.ts` enforces it. The app icon is `app/icon.svg` (a star on a blue square), which Next links from every page, so browsers no longer request `/favicon.ico`. Its two colours are written directly in the SVG because an image file cannot read the CSS tokens.

**Placeholder pages:** `/login`, `/register`, `/dashboard` and `/play` are minimal "coming soon" pages so the shells can be seen and tested. The tickets that build the real pages (TKT-028, TKT-029, TKT-066, TKT-042) replace them. Links to routes that do not exist yet (privacy, children, settings, grown-ups) lead to the friendly not-found page until their tickets land.

**Verified in a real browser** (headless Edge, development server): all four layouts plus the not-found page at 360, 768 and 1440 px wide with no horizontal overflow; one `<main id="main-content">` per page; unique titles; the skip link moves focus to main; parent Tab order is skip link, logo, Account, then the navigation; the account menu and Esc behave; at 360 px the Menu button opens the navigation and choosing a link closes it, with every header control at least 44 px; child Home, Back and Grown-ups are 64 px tall, named in the accessibility tree, ordered after the skip link, and Back and Home navigate correctly; no external links in child mode.

## 15. Audio (implemented in TKT-019)

Audio supports a child who cannot read yet; it never replaces text. **Every sound has a visible caption** (PRD FR-L4), and nothing breaks when sound is off.

**Pieces**

| Piece           | Where                                    | What it does                                                                                                                                                           |
| --------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AudioService`  | `lib/audio/audio-service.ts`             | Plays a bundled clip by key, or speaks text with the browser's speech engine. One sound at a time, `stop()`, `playSequence()`, mute preference. Never throws.          |
| Manifest        | `lib/audio/manifest.ts`                  | Clip keys to files in `public/audio` (`chime`, `pop`, `sparkle`).                                                                                                      |
| `AudioProvider` | `components/shared` (in the root layout) | One service for the app. Stops sound when the page is hidden or the provider unmounts.                                                                                 |
| `useAudio()`    | `hooks/useAudio.ts`                      | `play`, `playSequence`, `stop`, `setMuted`, `muted`, `playing`.                                                                                                        |
| `AudioButton`   | `components/shared`                      | A `BigButton` with a speaker icon and a **required visible caption** that is also its accessible name. Taps play `audioKey`, else speak `text` (default: the caption). |
| `SoundToggle`   | `components/shared`                      | A switch named "Sound" (state in `aria-checked`; "on"/"off" shown for sighted users). Mounted in the child UI by TKT-042.                                              |

**Rules**

1. **No autoplay.** Nothing is created or spoken until `play()` is called from a tap or key press. The browser call is made synchronously inside `play()`, before any `await`, so the user gesture still counts (required by iOS Safari and Chrome).
2. **One sound at a time.** Starting a sound stops the previous one; a replaced request never falls back to speech.
3. **Failure-tolerant.** A clip that will not load or play falls back to speech when there is text; with no text the outcome is "unavailable". Callers get an outcome (`clip`, `speech`, `muted`, `unavailable`) and never an exception, and show no error: the caption already carries the content.
4. **Mute persists** in `localStorage` (`ls.soundMuted`), survives blocked storage (in-memory for the page view), and muting stops what is playing. Muted buttons stay usable and show a crossed-out speaker.
5. **Speech** is unhurried but lively (rate 0.9) and bright and bouncy (pitch 1.3, raised on 3 December 2026 so it sounds friendly, not flat) with a safety timeout because some browsers never report the end of speech. **The voice** (`lib/audio/voices.ts`, 3 December 2026) is chosen for children: a warm, clear **female** English voice that is installed **on the device** (ranked list: Samantha, Ava, Allison, Serena, Tessa, Karen, Moira, Susan, Hazel, Zira, then any other non-male English voice). "Online" voices (Edge Natural, Chrome Google voices) are never used because they send the text to a company. If no suitable voice exists the browser default is used. What children hear therefore depends on the device; a recorded voice would sound the same everywhere (PRD Q1).
6. **No third-party services**: clips are our own files, speech uses the browser's engine (ADR-005). No text or audio leaves the device.
7. **Clips are small, short and quiet**: at most 1.5 s, 100 KB, peak at most half of full scale (tested). Every file must be in the manifest and in `docs/ASSET_LICENSES.md` (tested). The sample clips are generated by `apps/web/scripts/generate-audio.mjs` (original to the project).

**Findings from the browser check** (headless Microsoft Edge 157 on Windows, real mouse clicks, development server)

- Before any tap no audio file is requested and nothing plays.
- A script-started `new Audio().play()` without a user gesture is **rejected with NotAllowedError**, confirming that the gesture rule matters.
- A real click plays the clip (`play()` promise resolved, `ended` fired), the button shows "playing" and returns to idle at the end.
- Tapping a second sound pauses the first; only the second remains.
- Speech is available (332 voices), uses rate 0.85, pitch 1.1, language "en"; the "start" event fired and "end" fired for a short phrase. The first utterance's "end" was not yet seen after 1.5 s (voice start-up latency); the safety timeout covers a missing "end".
- A text-only button and a button whose key is not in the manifest both speak the text.
- Mute: the switch is "Sound", `aria-checked` follows, the choice is stored and survives a page reload; while muted nothing plays, no alert appears, captions stay and speakers show crossed out.
- Accessible names from Chrome's accessibility tree: "Chime" (button), "Sound" (switch). All audio buttons are 64 px tall.

**NOT verified: Safari / iOS and real devices.** I could not test Safari, iOS, or a physical device. What is known from documentation and not tested here: iOS Safari only starts audio and speech from a user gesture, speech may need a first spoken utterance inside a gesture before later ones work, a hardware silent switch can mute web audio, and the speech voice list loads late. The service is built for these (gesture-synchronous start, cancel-before-speak, timeout, graceful "unavailable") but this is unproven until someone taps the gallery buttons on an iPhone or iPad. **Please do this check** at `/dev/gallery` ("AudioButton and SoundToggle") when the app is reachable from a device, and tell me what you hear.

**Not yet sourced:** real animal-sound recordings and any recorded voice (PRD Q1, awaiting a licence decision). Until then speech covers words, letters and numbers.

## 16. Component gallery, accessibility checks and adding a component (implemented in TKT-021)

**The gallery** is at `/dev/gallery` (development only). It shows every child and parent component and variant, plus audio buttons, the loading and error states and a live API demo (press its button to send the requests). In production the route returns 404 **and the gallery code is not in the build at all**: `page.tsx` imports the content only inside the development branch, and `pnpm --filter @littlesteps/web check:build` (run in CI after the build) fails if the route is servable or if any build file contains gallery-only text.

**Automated accessibility checks** use `axe-core` directly through `test-utils/axe.ts` (`expectNoA11yViolations(container)`), not the `vitest-axe` wrapper, which has not been updated since January 2025. In jsdom two rules are adjusted: `color-contrast` is off (jsdom has no layout; contrast is covered by the token tests in `styles/contrast-pairs.ts` and by an axe run in a real browser), and `region` is on only for whole pages (`{ page: true }`). Tests prove the helper notices real problems (an unnamed button, an image without alt text, an unlabelled input, invalid ARIA, a malformed list, content outside landmarks).

- `app/dev/gallery/a11y.test.tsx`: the whole gallery as first shown, with the dialog open, with form errors, with sound off, and in calm mode.
- `components/a11y.test.tsx`: the four shells (menus open), every page, the not-found and error pages in both themes, loading and error states, the query boundary, audio buttons and link buttons.
- `app/dev/gallery/coverage.test.ts`: every component exported from `components/ui-child` and `components/ui-parent`, and every component file in `components/shared`, must be used in the gallery unless it is on the short exemption list in that test (providers and other things with no visible output, each with a reason).

**Adding a component: checklist**

1. Put it in the right place: `components/ui-child` (child area, 64 px targets), `components/ui-parent` (parent area, 44 px), or `components/shared`. Export it from the folder's `index.ts` if it has one.
2. Style it only with role utilities from `styles/tokens.css` (no raw colours; a test enforces it). Any new foreground/background pair goes into `styles/contrast-pairs.ts` and must pass in both themes.
3. Make it keyboard operable with a visible focus ring, give it an accessible name (the visible text where possible), and respect reduced motion (`useMotionVariants`).
4. Write its tests: behaviour, keyboard, states (disabled, error, loading, muted...), and negative checks for the behaviour that matters.
5. **Show every variant and state in the gallery** (`ChildGallery.tsx`, `ParentGallery.tsx`). The coverage test fails until you do, and the axe tests then check it.
6. Check it in a real browser at 360 px and desktop width (screenshot), and say in the ticket what you could not verify.
7. Update this document (component table) and the changelog.

**Verified in a real browser** (axe-core 4.14.0 injected into headless Edge, including real colour contrast): no violations on any page at 360 and 1280 px, or in the interactive states (form errors, dialog, sound off, calm mode, phone menu, account menu). Items axe marked "needs review" were examined and are listed in `tickets/COMPLETED.md`.

## 17. Child motion and colour direction (implemented in TKT-089; used by EPIC 15)

The child area is bright, lively and varied. This section is the direction; every later animation ticket follows it. Tokens live in `styles/tokens.css`, the JavaScript mirror of the motion tokens in `lib/motion-tokens.ts` (a test fails if they drift), the level logic in `lib/motion-level.ts`, and samples in the dev gallery ("Colour and motion direction"). The parent area is unchanged.

**Colour rules**

- Colour is for decoration and meaning, never the only cue. **Text always sits on a solid, contrast-checked surface** (AA, 4.5:1); gradients and the rainbow and bright colours are decoration only.
- No raw colour outside `tokens.css` (a test enforces it). The child theme keeps its soft-orange replacement for the red danger roles.

| Token                                 | Value         | Purpose                                                                                                |
| ------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------ |
| `--color-rainbow-coral`               | #FF6B57       | Rainbow accent: confetti, borders, shapes (decoration)                                                 |
| `--color-rainbow-orange`              | #FF9F1C       | Rainbow accent (decoration)                                                                            |
| `--color-rainbow-yellow`              | #FFD23F       | Rainbow accent (decoration)                                                                            |
| `--color-rainbow-green`               | #2EC27E       | Rainbow accent (decoration)                                                                            |
| `--color-rainbow-blue`                | #1FA2FF       | Rainbow accent (decoration)                                                                            |
| `--color-rainbow-violet`              | #8E5BFF       | Rainbow accent (decoration)                                                                            |
| `--color-cat-bright-alphabet`         | #E83E9A       | Saturated backdrop for the alphabet category (decoration; labels use the existing `cat-alphabet` role) |
| `--color-cat-bright-numbers`          | #3D8BFF       | Same for numbers                                                                                       |
| `--color-cat-bright-colours-shapes`   | #FF8A1F       | Same for colours and shapes                                                                            |
| `--color-cat-bright-animals`          | #26C46B       | Same for animals                                                                                       |
| `--color-cat-bright-objects`          | #FFC800       | Same for everyday objects                                                                              |
| `--color-sticker-pink`                | #FF9EC7       | Sticker and reward label fill; dark text (`text-fg`) on it passes 4.5:1                                |
| `--color-sticker-lime`                | #B8E45A       | Sticker fill, dark text                                                                                |
| `--color-sticker-aqua`                | #5FD9D1       | Sticker fill, dark text                                                                                |
| `--color-sticker-lilac`               | #C3A6FF       | Sticker fill, dark text                                                                                |
| `--color-sticker-peach`               | #FFB48A       | Sticker fill, dark text                                                                                |
| `--color-sticker-lemon`               | #FFE066       | Sticker fill, dark text                                                                                |
| `--background-image-gradient-sky`     | sky to blue   | Page background behind decoration (`bg-gradient-sky`)                                                  |
| `--background-image-gradient-meadow`  | sky to green  | Background for animals and nature scenes (`bg-gradient-meadow`)                                        |
| `--background-image-gradient-sunrise` | sun to orange | Background for rewards and celebrations (`bg-gradient-sunrise`)                                        |

Each sticker pair (dark ink on the sticker fill) is in `styles/contrast-pairs.ts` and checked in both themes.

**Motion language** (consistent everywhere)

- Idle life: gentle bobbing, blinking, drifting clouds; small and slow.
- Feedback: squash and stretch on press, bounce on success, a soft wiggle (never a buzzer) when an answer needs another try.
- Celebration in three levels: 1 a small sparkle (correct answer), 2 a burst (activity finished), 3 a full celebration (badge earned).
- Transitions: slide and fade between activities, parallax drift on category backgrounds.
- Motion never blocks interaction.

| Token                      | Value                             | Purpose                                                     |
| -------------------------- | --------------------------------- | ----------------------------------------------------------- |
| `--duration-press`         | 150 ms                            | Press squash                                                |
| `--duration-feedback`      | 250 ms                            | Correct or try-again feedback                               |
| `--duration-feedback-slow` | 400 ms                            | Slowest feedback (the upper limit)                          |
| `--duration-transition`    | 300 ms                            | Slide and fade between screens or activities                |
| `--duration-celebrate-1`   | 600 ms                            | Celebration level 1: sparkle                                |
| `--duration-celebrate-2`   | 1200 ms                           | Celebration level 2: burst                                  |
| `--duration-celebrate`     | 1800 ms                           | Celebration level 3: full celebration (never more than 2 s) |
| `--duration-idle-bob`      | 3200 ms                           | One idle bob cycle                                          |
| `--duration-idle-drift`    | 24000 ms                          | One parallax or cloud drift cycle                           |
| `--ease-bounce`            | cubic-bezier(0.34, 1.56, 0.64, 1) | Playful overshoot: hops, pops, squash                       |
| `--ease-soft`              | cubic-bezier(0.4, 0, 0.2, 1)      | Calm, even movement: idle, drift                            |
| `--ease-out-soft`          | cubic-bezier(0, 0, 0.2, 1)        | Things arriving: enter and fade in                          |

**MotionLevel** (`lib/motion-level.ts`, also `useMotionPreference().level`) decides what plays:

| Level  | When                               | Plays                                                                                   |
| ------ | ---------------------------------- | --------------------------------------------------------------------------------------- |
| `full` | Neither setting is on              | Every motion above; idle loops; celebrations up to level 3                              |
| `calm` | A parent turned on calm mode       | Soft fades only, no movement through space, nothing loops, celebrations stay at level 1 |
| `off`  | The device asks for reduced motion | Nothing moves: the still frame, the caption and the text                                |

Helpers: `allowsMovement`, `allowsFades`, `allowsLooping`, `maxCelebrationLevel`. A calm or off child still gets the same meaning (a still star and the words "Well done"), never a missing reward.

**Which tool for what**

| Tool          | Use it for                                                                            | Do not use it for                                                                 |
| ------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Framer Motion | Interface motion: presses, transitions, layout, simple celebrations                   | Complex character animation                                                       |
| Lottie        | Designed vector animation: mascot moments, confetti, sparkles, ambient scenery        | Anything that must be interactive in 3D                                           |
| Three.js      | A few interactive 3D accents: a collectible star or badge to spin, a shape to explore | Anything required to finish an activity; whole-screen scenes on low-power devices |

**Guardrails**

1. `MotionLevel` decides what plays; calm and off give a still frame or a fade, never a loss of meaning.
2. No flashing more than 3 times a second, no large high-contrast flicker, no looping motion that cannot be paused beyond 5 seconds (the gallery samples play at most twice). Each animation gets a written photosensitivity review.
3. Wrong answers get encouragement, never a sad animation or a harsh sound (ADR-010).
4. Heavy motion code loads lazily, only where used, with a still or 2D fallback (ARCHITECTURE, Motion, animation and 3D).
5. Every animation or model file has a source and licence in docs/ASSET_LICENSES.md.
6. Everything is checked at 360 px and tablet width, in calm mode, with the keyboard, and with axe.

**Using Lottie (implemented in TKT-090)**

`components/shared/LottieAnimation` plays an animation by key from `lib/animation/manifest.ts` (files in `public/animations`, each under 20 KB and listed in ASSET_LICENSES.md).

- `<LottieAnimation animationKey="star-burst" label="A star bursts" />` plays by itself; leave `label` out for pure decoration (then it is hidden from assistive technology). `trigger="tap"` makes it a button (a `label` is required) that plays once when pressed.
- It follows the motion level: `full` plays; `calm` and `off` show the still frame (`posterFrame`), a tap included. It pauses when scrolled out of view or the tab is hidden, never plays sound, and keeps a static picture (`fallback`) while loading and if the file or player fails.
- Loops stop on their still frame after `loopSeconds` (default 5). Pass `Infinity` only on a screen that gives a way to stop them. `previewLevel` is for the gallery and tests only.
- The player (`lottie-web` light build) is imported only inside the component, so screens that do not show an animation never load it.

**Using 3D (implemented in TKT-091)**

`components/shared/Scene3D` shows one of three procedural scenes by key (`star`, `shapes`, `burst`; described in `lib/three/scene-meta.ts`, built in `lib/three/scenes.ts`).

- `<Scene3D sceneKey="star" label="A spinning golden star" />`. The `label` names the 3D view; the scene's written description is read as its description, with the instruction to turn it.
- It turns by touch or mouse drag and by the arrow keys (it is a tab stop once ready, with the standard 3 px focus ring). Scene colours come from the design tokens at runtime.
- Motion: `full` draws continuously; `calm` and `off` draw a still scene and redraw only when the person turns it. It pauses when scrolled away or the tab is hidden.
- Weak devices (4 or fewer cores, or 2 GB or less) get simpler materials, fewer polygons, pixel ratio 1 and 30 frames a second (otherwise up to pixel ratio 2 and 60).
- Without WebGL, if the context is lost, or on any error, a picture (`fallback`) and the written description stay and the page works as before. Everything is freed when it leaves the screen.
- Use it as an accent only (a reward to turn, a shape to explore), never for anything needed to finish an activity. `previewLevel` is for the gallery and tests only.

**Using the delight kit (implemented in TKT-092)**

Import from `@/components/delight`. Every piece reads the motion level: `full` moves, `calm` only fades, `off` is still, and in every case the words are shown and nothing is lost when the sound is muted.

| Component                                                               | What it is for                                                                                                                                                                                                                                                   | Calm and off                                                         |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `Celebration level={1 \| 2 \| 3}`                                       | 1 a small sparkle (a correct answer, 0.6 s), 2 a burst (an activity finished, 1.2 s, with the star-burst Lottie), 3 a full celebration (a badge, 1.8 s, star-burst and sparkles Lottie plus 16 pieces). Calls `onDone` when its time is up. Ignores the pointer. | A star that fades in (calm) or sits still (off), with the same words |
| `useCelebration()` (`@/hooks/useCelebration`)                           | `celebrate(level)` plays the level's sound **inside the tap** (browsers require it) and returns the level to show; it also gets the animations ready early at the full level                                                                                     | No preload at calm or off                                            |
| `MascotReaction reaction="cheer" \| "think" \| "encourage" \| "sleepy"` | Pip reacts with words: well done, working it out, "Nearly! Try again." (a soft wiggle and kind words, never a sad face), time for a rest                                                                                                                         | A soft fade (calm), still (off)                                      |
| `IdleMascot`                                                            | A floating Pip who is a real button ("Pip, tap to say hello") and cheers when tapped. It floats for about 5 seconds when it appears and then rests                                                                                                               | A happy face on tap, no bounce                                       |
| `CategoryBackground category="animals"`                                 | A soft gradient, two drifting shapes (parallax, one 5-second pass) and drifting clouds, behind a **solid white panel** that holds the content                                                                                                                    | Everything still                                                     |
| `PageTransition`, `RevealGroup` and `RevealItem`                        | A page that slides and fades in (0.25 s), and tiles that appear one after another (0.06 s apart)                                                                                                                                                                 | Fade only (calm), immediate (off)                                    |

`previewLevel` on each is for the gallery and tests only. Reuse these in the gentle-feedback and rewards tickets rather than building new animations.

**Photosensitivity review (per animation).** The test for each: no luminance flash of more than 3 per second, no large high-contrast flicker, no looping motion beyond 5 seconds.

| Animation                          | Review                                                                                                                                                      |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Celebration pieces (levels 1 to 3) | Small coloured dots that move once outwards and fade once (opacity 1, 1, 0). No repeat, no flicker.                                                         |
| Celebration star                   | Pops in once (scale, a slight turn). Calm: one fade in.                                                                                                     |
| `star-burst` Lottie                | Plays once, 1.2 s: a star and six sparks growing and fading. No flashing.                                                                                   |
| `sparkles` Lottie                  | Three small sparkles twinkling one after another, each for 0.67 s, so about 1.5 pulses a second in total, small and on a light page; stops after 5 seconds. |
| Mascot reactions                   | Movement of Pip (a hop, a soft wiggle, a tilt, a slow breath), not light changes. The calm forms dip opacity to 0.8 at most, once, over 0.6 s or more.      |
| Floating mascot                    | Two slow bobs (2.5 s each), then rests.                                                                                                                     |
| Category backgrounds               | A slow drift once over 5 seconds; clouds stop after 5 seconds. Pale colours, no contrast changes.                                                           |
| Transitions                        | One 0.25 s fade and slide.                                                                                                                                  |

Measured in a real browser (frames of the three celebration levels playing together, sampled about 4 times a second): the largest change in the page's brightness between two frames was 0.2 per cent and there were no opposing brightness changes, so no flashes. That sampling cannot see changes faster than about 2 per second, so the review above (and `lib/delight.test.ts`, which checks every variant's flash rate and dip) is the main evidence.

**Child scenery (TKT-107).** `components/shell/ChildScenery` draws a static sky, sun, clouds and hills behind all child screens (`app/(child)/layout.tsx`). It is decoration: hidden from assistive technology, ignores the pointer, never moves, tokens only. Text never sits on it directly except large headings on the pale sky; tiles, panels and buttons are solid. Tiles have a white border, a white picture bubble and a white star pill.
