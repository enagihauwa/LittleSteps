# LittleSteps — Design System

Status: DRAFT v0.1 — tokens finalised in TKT-014; components built in TKT-015/016.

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

## 2. Colour tokens

All text/background pairs must meet WCAG AA (4.5:1 body, 3:1 large text and UI). Final values are validated in TKT-014; initial proposal:

| Token           | Hex                        | Use                 |
| --------------- | -------------------------- | ------------------- |
| `primary-500`   | #3B82F6 → tuned to #2F6FE4 | Main actions, links |
| `secondary-500` | #FF8A3D                    | Accents, highlights |
| `sun-400`       | #FFCF33                    | Stars, rewards      |
| `leaf-500`      | #3CB371                    | Success, "correct"  |
| `berry-500`     | #E0509B                    | Playful accent      |
| `sky-100`       | #EAF4FF                    | Child background    |
| `ink-900`       | #1F2937                    | Text                |
| `ink-600`       | #4B5563                    | Secondary text      |
| `ink-100`       | #F3F4F6                    | Parent background   |
| `cloud-0`       | #FFFFFF                    | Surfaces            |
| `focus-ring`    | #1D4ED8 (3 px + offset)    | Focus indicator     |

Category colours: alphabet = `berry`, numbers = `primary`, colours-shapes = `secondary`, animals = `leaf`, objects = `sun`. Feedback never relies on colour alone (icon + motion + text/audio). No red "error" treatment in child UI; use a soft orange wiggle plus "Try again".

Dark mode: not in MVP for child UI; parent UI honours `prefers-color-scheme` in a later ticket if time allows.

## 3. Typography

- Child: rounded display font (candidate **Baloo 2** or **Nunito**, self-hosted via `next/font`), numbers/letters shown in a clear single-storey-"a" friendly face for letter learning (candidate _Andika_, designed for early readers). Final selection in TKT-014.
- Parent: **Inter** or system UI stack.
- Scale (rem): child — 1.25 / 1.75 / 2.5 / 4 / 8 (letter display up to 12 rem); parent — 0.875 / 1 / 1.125 / 1.5 / 2.

## 4. Spacing, radius, shadows

- Spacing: 4 px base scale (4, 8, 12, 16, 24, 32, 48, 64). Child layouts use generous gaps (≥ 16 px between targets).
- Radius: `sm 8`, `md 16`, `lg 24`, `xl 32`, `full`. Child components default `lg`+; parent default `md`.
- Shadows: soft layered ("pillowy") for child cards; subtle `shadow-sm/md` for parent.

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
