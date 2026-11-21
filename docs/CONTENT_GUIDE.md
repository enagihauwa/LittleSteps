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

- `mediaKey` and `audioKey` are lower-case keys (letters, digits, `.`, `_`, `-`). They must be listed in the asset manifest (`DEFAULT_ASSET_MANIFEST` in `packages/shared/src/content.ts`): `mediaKeys` are the pictures in `packages/shared/src/media.ts` (an emoji and its words per key until artwork exists), `audioKeys` are the sounds. Add a key to the manifest in the same change that adds the file, and record its source and licence in `docs/ASSET_LICENSES.md`.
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

## 8. Putting content into the database

`pnpm db:seed` (with `DATABASE_URL` set) validates `SEED_CONTENT` and writes it. It is safe to repeat: rows are matched on slug or position, so nothing is duplicated and edits are applied; questions and options removed from the content are deleted, but categories, lessons and activities are never deleted (progress refers to them), so retire one with `isPublished: false`. Content that fails validation is refused before anything is written.

## 9. The alphabet pattern (TKT-037)

Nine lessons (A to C ... V to X, then Y and Z), each with a flashcard activity ("A is for apple": the prompt starts with the letter), a picture-recognition activity (one picture starts with the letter, two do not) and a matching activity (letter to picture). Other categories follow the same shape.

## 10. The numbers pattern (TKT-038)

Four lessons (1 to 5, 6 to 10, 11 to 15, 16 to 20; older age groups for bigger numbers), each with: a flashcard per number ("7 is seven"), a counting activity (how many apples, stars, ducks ...; choices are the right number and two near misses between 1 and the lesson's biggest), a matching activity (digit to an amount written in words with the counted object, so the digit is never given away) and a multiple-choice activity (which number is "seven"). Counting pictures are emoji for now (`numbers.*` in `packages/shared/src/media.ts`); renderers must space them so they do not overlap.

## 11. The colours and shapes pattern (TKT-039)

Four lessons: primary colours (red, blue, yellow), more colours (green, orange, purple), basic shapes (circle, square, triangle, rectangle, star, heart) and sorting (3-year-olds and up). **Colour is never the only cue:** every colour picture comes with the colour's word as its label or prompt, and each colour is also shown with a familiar object ("a banana is yellow"). Shapes are plain dark glyphs (no colour needed). Sorting activities give each box a name (`config.bins`) and every thing a word label; each thing's `matchGroup` is the key of its box. The pictures are emoji and glyphs for now (`colours.*`, `shapes.*` in `packages/shared/src/media.ts`).

## 12. The animals pattern (TKT-040)

Three lessons of four animals (farm and pets for 2-year-olds and up, wild for 3 and up). Each animal has a picture, its name and its **sound written out** ("Moo"): the written sound is the visual caption and the words the app speaks, because no recorded clips are bundled yet (see docs/ASSET_LICENSES.md). Activities: a flashcard per animal, "which animal says Moo?", matching each animal to its written sound, and a memory game with two cards of each animal. When recorded clips with verified licences exist, add them to the audio manifest and set `audioKey` on the questions; nothing else changes.

## 13. The everyday objects pattern (TKT-041)

Four lessons of eight items: fruits and vegetables, around the house, my body, getting around (the last for 3-year-olds and up). Each has flashcards ("This is an apple", "These are grapes") and a find-it question with one right answer. Fruits and vegetables and transport also have **sorting** (fruit or vegetable; land, air or water), and house and body have name matching. Pick sort items that are clearly one or the other: tomato is left out because it is a fruit that adults call a vegetable. **Body parts** are the neutral set head, hands, feet, eyes, ears, nose, mouth and tummy, asked as pointing questions ("Where is your nose?": touch the picture, then your own nose). Pictures are emoji for now; "tummy" is a shirt picture (`body.tummy`) because there is no neutral tummy emoji, to be replaced by artwork.

## 14. Alphabet cards (TKT-045)

An alphabet flashcard's words must start with the letter and " is for " ("A is for apple"): the card finds the letter from them and shows both cases big. The letter's name is spoken from `LETTER_NAMES_SPOKEN`, not from the content, so no audio key is needed for it.

## 15. Number cards and counting (TKT-046)

A number flashcard's words must start with the number and " is " ("7 is seven"), and its picture key is the counting object it shows that many of (`numbers.duck`): the card draws seven ducks. A counting question's `mediaKey` is the object to count and its correct option's label is the number (1 to 20): the renderer draws that many objects, the child taps each one to count it, and then picks the number.

## 16. Puzzles (TKT-054)

A puzzle activity has `config: { pieces: 2 | 4 | 6 | 9 }` and one question with a `prompt` ("Put the apple back together") and a `mediaKey` (the picture to cut up; any key in the media tables), and no options. Pieces are cut from the picture automatically, so a new puzzle needs no new art. Prefer 2 pieces for age 2, 4 for age 3 and 6 for age 4 and up. The seeded puzzles are in the objects lessons (apple 2 pieces, book 4, aeroplane 6).

## 17. What every lesson must contain (TKT-056)

Every lesson has **at least one flashcard** (to meet the things) and **at least one game** (anything that is not a flashcard). Every activity type must be used somewhere in the content and has a renderer; matching is in every category, memory in animals, puzzles in objects, sorting in objects and in colours and shapes. `apps/web/features/play/lesson/seedCoverage.test.tsx` checks all of this, renders every seeded activity through the real renderer registry, and pins the content totals (5 categories, 24 lessons, 84 activities, 267 questions, 592 options): change those numbers on purpose, together with this guide, when content is added. The colour-and-shape sorting lesson opens with a flashcard of the six things to be sorted ("An apple is red").

## 18. Rewards (TKT-061)

Rewards are in `prisma/seed-data/rewards.ts`: `code` (lower-case kebab-case, never changed once children have earned it), `title` and `description` (short, warm and positive: the same banned-word check as the feedback phrases applies, and a test fails on words like "fail" or "wrong"), `type` (BADGE or MILESTONE), `iconKey` (names the picture the app shows), `ruleType` and `ruleParams` (when it is earned) and `sortOrder` (unique). The rule types are `FIRST_LESSON`, `LESSONS_COMPLETED { count }`, `CATEGORY_COMPLETED { categorySlug }`, `ALL_CATEGORIES_TRIED` and `PERFECT_ACTIVITY`. **Nothing may depend on time** (no streaks, days or "come back"), and nothing is ever taken away. When a category is added, add its "star" badge here (a test checks that every category has one). `pnpm db:seed` loads them; to retire a reward set `isActive` to false in the database instead of deleting it.
