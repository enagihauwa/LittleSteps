# Content guide

How to write learning content for LittleSteps. Content is typed TypeScript in `prisma/seed-data/` and is checked by `validateContent` (`packages/shared/src/content.ts`) every time `pnpm test` runs, so mistakes fail the build instead of reaching a child.

## 1. The shape

```
category  (slug, title, iconKey, colorToken, sortOrder, lessons[])
  lesson  (slug, title, minAgeGroup, sortOrder, activities[])
    activity  (type, title, instruction?, audioKey?, config, sortOrder, questions[])
      question  (prompt?, mediaKey?, audioKey?, sortOrder, options[])
        option  (label?, mediaKey?, audioKey?, isCorrect, matchGroup?, sortOrder)
```

- Add a category to `SEED_CONTENT` in `prisma/seed-data/index.ts`. Seeding is by slug, so running it again never duplicates (TKT-037 builds the seeder).
- `slug`s are lower-case kebab-case and unique among siblings. `sortOrder` is unique among siblings and decides the order shown.
- `minAgeGroup` (AGE_2 to AGE_5) is the youngest age the lesson suits; older children see it too.
- Unknown fields are errors, not ignored.

## 2. Pictures and sounds are keys, never addresses

- `mediaKey` and `audioKey` are lower-case keys (letters, digits, `.`, `_`, `-`). They must be listed in the asset manifest (`DEFAULT_ASSET_MANIFEST` in `packages/shared/src/content.ts`): `mediaKeys` for pictures, `audioKeys` for sounds. Add a key to the manifest in the same change that adds the file, and record its source and licence in `docs/ASSET_LICENSES.md`.
- No addresses anywhere: no `http://`, no leading `/`, no `data:`. Files are served from the app's own origin by the web asset manifest.

## 3. Every picture has words (text equivalent)

Audio and pictures are never the only way to understand an item (docs/DESIGN_SYSTEM.md, accessibility):

- A question with a `mediaKey` must have a `prompt`.
- An option with a `mediaKey` must have a `label`.
- Every option needs a `label` or a picture.

The words are shown as the caption and read by screen readers.

## 4. Activity types and their `config`

`config` is checked per type; unknown keys are errors. Defaults are filled in when the API serves the activity.

| Type                  | `config`                                      | Rules for questions and options                                                              |
| --------------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `FLASHCARD`           | `{ autoSpeak?: boolean }` (default false)     | A question per card with a `prompt` (and usually `mediaKey`, `audioKey`). No options needed. |
| `MULTIPLE_CHOICE`     | `{ shuffleOptions?: boolean }` (default true) | 2 to 4 options per question, exactly one `isCorrect`.                                        |
| `PICTURE_RECOGNITION` | `{ shuffleOptions?: boolean }` (default true) | Same, options normally have `mediaKey` and `label`.                                          |
| `MATCHING`            | `{ pairs: 2 to 6 }`                           | Every option has a `matchGroup`; options with the same group belong together.                |
| `MEMORY`              | `{ pairs: 2 to 8 }`                           | Options are the cards; pairs share a `matchGroup`.                                           |
| `PUZZLE`              | `{ pieces: 4, 6 or 9 }`                       | The question's `mediaKey` is the picture to assemble (with a `prompt`).                      |
| `SORTING`             | `{ bins: [{ key, label }] }` (2 to 4 bins)    | Every option has a `matchGroup` that is one of the bin keys.                                 |
| `COUNTING`            | `{ max: 1 to 20 }`                            | 2 to 4 number options, exactly one `isCorrect` (the right count).                            |

## 5. Tone

- Wrong answers get encouragement, never a sad animation or a harsh sound (ADR-010). Instructions say what to do, in a few words a young child hears and a parent can read.
- Use clear, familiar objects. Keep a question's distractors from the same category.

## 6. What the API sends

`GET /activities/:activityId` returns the activity with questions and options in order, including `isCorrect`, so games can answer instantly (ADR-007). That is fine for toddler content; stars are still worked out by the server from the answers submitted at the end. Unpublished content (activity, lesson or category) is a `404`.

## 7. Checking your content

`pnpm --filter @littlesteps/shared test` runs the validator on `SEED_CONTENT`. It reports every problem with where it is, for example: `category "alphabet" lesson "a-to-c" activity "Find the apple" (PICTURE_RECOGNITION) question 1: a picture needs a prompt (its text equivalent)`.
