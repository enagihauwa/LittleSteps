# Activity renderers

How a game or quiz plugs into the lesson player (TKT-043). Every activity type (flashcards, matching, memory, sorting, ...) is a **renderer**: a React component that follows one small contract. The player never needs to know how any game works.

Code: `apps/web/features/play/lesson/` (`contract.ts`, `renderers.ts`, `LessonPlayer.tsx`). Content rules and each type's `config`: [CONTENT_GUIDE.md](CONTENT_GUIDE.md).

## The contract

```ts
interface ActivityRendererProps {
  activity: ActivityData; // the full activity from GET /activities/:id
  onComplete: (result: { misses: number }) => void;
  onHint: () => void;
}
type ActivityRenderer = ComponentType<ActivityRendererProps>;
```

- **`activity`** has `type`, `title`, `instruction`, `audioKey`, `config` (already checked by the API, defaults filled in) and `questions`, each with its `options` (`label`, `mediaKey`, `audioKey`, `isCorrect`, `matchGroup`). Correctness is included so the game can answer at once (ADR-007); the server still works out stars from the answers submitted at the end (TKT-058).
- **`onComplete`** is called **once**, when the child has finished. `misses` is the total number of wrong tries (0 for a perfect run). The player then moves to the next activity, or to the completion screen after the last.
- **`onHint`** is called each time the child is given a hint, so the player can count them.

The player already shows the activity title, the instruction in words with a "Hear what to do" button (a renderer's own sound buttons should be named for what they play, for example "Hear it" on a card, so two buttons never share a name), the progress dots, and the way out. A renderer draws only the game itself.

## What a renderer must do

- Follow the child-area rules: large targets, visible focus, works by touch, mouse and keyboard, words alongside pictures and sounds, no external links, wrong answers get encouragement only (ADR-010).
- Use the delight kit for feedback (`useCelebration`, `MascotReaction`) and respect the motion level (`useMotionPreference().level`): full moves, calm only fades, off is still.
- Call `onComplete` from the child's own tap or key press where possible (so a sound started with it is allowed by the browser).

## The registry

`renderers.ts` exports `RENDERERS`, a map from `ActivityType` to renderer. Each game's code is loaded only when needed (TKT-079): add a loader there, render inside `<Suspense>`, and test a game by importing its component directly. The registry:

```ts
const loaders: Record<ActivityType, () => Promise<ActivityRenderer>> = {
  FLASHCARD: () => import("./renderers/Flashcards").then((m) => m.Flashcards),
  // ... one entry for every ActivityType
};
export const RENDERERS: CompleteRendererRegistry = {
  FLASHCARD: lazyRenderer("FLASHCARD"),
  // ...
};
```

`CompleteRendererRegistry` is `Record<ActivityType, ActivityRenderer>`, so adding a type to `ACTIVITY_TYPES` without a renderer **does not compile**, and a test (`seedCoverage.test.tsx`) renders every seeded activity through the registry. The player takes `renderers` as a prop (default `RENDERERS`), so tests pass stub renderers without touching the real registry.

## An activity type with no renderer

Every type has a renderer, so this should never happen. If the server ever serves a type newer than the app, the player shows nothing for it: it moves straight on and records it as `skipped: true` (no placeholder screen), so the child can always finish the lesson.

## What the player does for every renderer

- Loads the lesson (titles and types), then **only the current activity** when its turn comes.
- Remembers where the child got to **in memory only**, so leaving and coming back in the same visit continues from the same activity; a refresh or a new visit starts again. Finishing the lesson clears it.
- Says so kindly when a load fails and offers "Try again" (a failed load is retried twice automatically first). A lesson that does not exist shows the child-friendly not-found page.
- Ends with a completion screen: a level 2 celebration (words and sound), the **stars the server confirmed** (see below), "Play again" and "Back to lessons".
- Calls the optional `onFinish(played)` once, with `{ activityId, type, skipped, misses, hints }` for each activity (the player itself saves attempts; see below).
- Returns to the category the child came from ("Stop for now" and "Back to lessons"), using the `?category=` part of the lesson link; only a plain category slug is accepted there.

## Category card designs for flashcards (TKT-044, TKT-045)

The flashcard renderer has a **variation slot** so each category can show its cards its own way. A variant is `{ Card, speech? }` (`CardVariant` in `renderers/FlashcardRenderer.tsx`): `Card` draws the card from `{ question, picture, position, total }`, and `speech(question)` optionally gives the words to speak (used by the card's Hear it button and by speaking while turning). The variants the app has are in `renderers/Flashcards.tsx` (`CARD_VARIANTS`), keyed by the part of the card's picture key before the dot (`alphabet` for `alphabet.apple`); a card whose category is not listed uses the plain card.

- **Alphabet (TKT-045):** the capital and small letter together in the early-reader font (Andika), the object, and "A is for apple". Tapping the letters says the letter's name and lights them for a moment (one colour change); Hear it says the name, then the words ("ay. A is for apple"). Letter names are spelled out as plain words in `LETTER_NAMES_SPOKEN` (`packages/shared/src/media.ts`), because speech engines read a lone "A" or "I" unreliably; reuse that table in the matching and picture-recognition activities.

- **Numbers (TKT-046):** the numeral big (tap says the number and lights it), the words ("7 is seven") and that many objects in a group, up to 20. The card finds the number from the words, which must start with the number, so the picture key is the counting object (`numbers.apple`).

## Counting renderer (TKT-046)

`COUNTING` (`renderers/CountingRenderer.tsx`): per question the child taps each object to count it. Each tap speaks the next number ("one, two ...") and shows it on the object; an object cannot be counted twice (also for several taps in one frame). When all are counted it shows "That is 5!" and then the choice of numbers. A right choice moves on (small celebration); a wrong one says "Nearly!" and counts as a miss; after two wrong ones the right number is marked and `onHint` is called once. The number is the correct option's label (1 to 20); a question without one is skipped with a Next button. The activity completes with the total misses after the last question. Objects are real buttons (Enter and Space work), at least 64 px, in rows that fit a phone at 20 objects.

- **Colours (TKT-047):** a large swatch with a different pattern on each colour (dots, lines, waves, stripes, crosses, checks) so the colour is never the only cue, an example object, and the words ("Red: an apple is red"). Tapping the swatch says the colour and rings it for a moment. The colour comes from the picture key (`colours.red`).
- **Shapes (TKT-047):** the shape drawn as SVG (`renderers/ShapeIcon.tsx`, reusable by sorting and puzzles) with "This is a circle". Tapping says the shape and lights its panel. The shape comes from the picture key (`shapes.circle`); a new shape needs a path in `SHAPE_PATHS`.

- **Animals (TKT-048):** the animal big, its name and its sound written as a caption ("Moo!"). "Make the sound" says the sound once and gives the animal one gentle wiggle (full motion only; at calm and off the ring and caption are the feedback). The name and caption are always on screen, so the card works muted. The words must be `Name says "Sound"` (the card reads both from them). No recorded clips yet (PRD Q1): the sound is spoken from the written sound, and an `audioKey` can replace it later.

- **Everyday objects (TKT-049):** one card design for fruit and vegetables, things around the house, body parts and transport (`renderers/ObjectCard.tsx`, registered for the `objects`, `body` and `transport` picture-key prefixes). It shows the theme's icon and name above the picture, the picture big, and the words. Tapping the picture says the words (or the clip, if the question has an `audioKey`) and lights the panel. The theme comes from the picture key (the media tables in `packages/shared/src/media.ts`); a new item must be in one of those tables. Every category now has its own card design. The body-parts "touch the part" game is the picture-recognition renderer (TKT-051).

## Gentle feedback (TKT-050)

Every activity that asks a question uses the same feedback (`features/play/feedback/`):

- **Rules** (`machine.ts`, plain data, no React): first miss is **retry** ("Try again!"), second is **hint** (the right answer glows and the renderer calls `onHint` once), third is **reveal** (the answer is shown; the child taps it to go on). Misses are counted at most three times per question, and nothing is ever taken away. A right answer is **success**.
- **Words** (`packages/shared/src/feedback.ts`): one bank for success, retry, hint and reveal, picked at random but never the same twice in a row. A test scans every phrase for harsh words (wrong, no, sorry, fail, lose ...), digits and length, so a careless edit cannot bring in negative language.
- **In a renderer:** `const feedback = useActivityFeedback();` then `const result = feedback.answer(option.isCorrect)` **from the tap itself** (the sound only plays from a tap). `result` has `status`, `misses`, `hints` and `revealed` straight away. Use `feedback.highlightAnswer && option.isCorrect` to make the right option glow, call `feedback.reset()` when moving to the next question, add up `result.misses` for `onComplete({ misses })`, and show `<FeedbackOverlay feedback={feedback} />`.
- **What the child sees and hears:** the words (spoken, and in a polite live region), Pip's soft wiggle after a miss (fades at calm, still at off), and the small celebration after a right answer. Never a red cross, a score or negative words.
- The counting renderer uses it today; the picture-recognition, matching and other quiz renderers (TKT-051 onward) should too.

## Choice renderer: multiple choice and picture recognition (TKT-051)

`MULTIPLE_CHOICE` and `PICTURE_RECOGNITION` share one renderer (`renderers/ChoiceRenderer.tsx`). Per question it shows the words ("Which one is the cow?"), an optional picture, a "Hear the question" button (nothing is spoken by itself) and two to four big options, each a picture with its name. A question is playable with 2 to 4 options and exactly one right one; anything else is skipped kindly with a Next button. Options are shuffled once per play with a seeded shuffle (`seededShuffle`, so tests can pin it) and then stay put; `shuffleOptions: false` keeps the content order. Wrong choices use the shared gentle feedback (retry, hint after two with the right option glowing and `onHint` once, reveal after three): tried options soften but stay usable. The right choice moves on; the activity completes once after the last question with the summed misses. Options are real buttons in one tab stop (roving): Tab enters the group, the arrow keys move between options, Enter or Space chooses. The body-parts "touch the part" game is this renderer on the body lessons (the instruction asks the child to touch their own body).

## Matching renderer (TKT-052)

`MATCHING` (`renderers/MatchingRenderer.tsx`) joins items on the left to their partners on the right. A question's options each have a `matchGroup` and every group has exactly two options (2 to 6 groups); the first of each group is the left item, the second the right one (`pairsOf`). The right column is shuffled once per play (seeded). Three ways to play, always all available: **tap an item, then tap its partner** (or the partner first); **drag** a left item onto its partner (`@dnd-kit/core`: mouse with a 6 px start distance, touch with a 150 ms hold so scrolling still works); and the **keyboard**: the items are real buttons, so Tab and Enter or Space do the tap-tap way. Tap and drag share one `attempt(left, right)` function. A wrong match snaps back with the shared gentle feedback; after two misses the right partner of the last item tried glows (and `onHint` is called once), after three it stays shown. A matched pair is locked, disabled and shows the same number on both items (not only colour). What was picked up and matched is written in a polite live region. The activity completes once, when every pair is matched. A question that is not a valid set of pairs is skipped with a Next button.

dnd-kit's own keyboard sensor and ARIA attributes are not used: the tap-tap path is the keyboard path, which is simpler for children and grown-ups than dnd-kit's pick-up-and-move keys, and avoids a second set of announcements.

## Memory renderer (TKT-053)

`MEMORY` (`renderers/MemoryRenderer.tsx`): a question's options are the cards, every option has a `matchGroup` and each group has exactly two cards (2 to 8 groups, so 4 to 16 cards; the content's `config.pairs` says how many). The cards are shuffled once per play (seeded) and start face down (a "?" back that is decoration). Turn two: a pair stays face up and locked; otherwise both turn back after 1.2 s (`TURN_BACK_MS`), and cards cannot be turned during that pause. There is no move counter, timer or score. Wrong pairs use the shared gentle feedback (a kind phrase; after two misses one hidden pair glows and `onHint` is called once). Every face shows its picture and its name in words, and each turn is written in a polite live region ("Turned over: cat. Find its pair."). The flip is a turn at full motion, a fade at calm, and instant at off. Cards are buttons (Tab, Enter or Space), at least 64 px, in 2, 3 or 4 columns. Completes once when every pair is found.

## Puzzle renderer (TKT-054)

`PUZZLE` (`renderers/PuzzleRenderer.tsx`, geometry in `renderers/puzzleGeometry.ts`): a picture is cut into `config.pieces` big pieces (2 side by side, 4 as 2 by 2, 6 as 3 by 2, 9 as 3 by 3). The picture is the question's `mediaKey` (drawn as a square of 216 px; each piece shows its part of it, so pieces are at least 72 px wide) and the question's words are the heading ("Put the apple back together"). The places are a faint grey outline of the picture with dashed edges; the pieces wait in a shuffled tray (seeded). Three ways to play, as in matching: **drag** a piece onto its place (`@dnd-kit/core` through the shared `useChildSensors`, `renderers/dnd.ts`: mouse after 6 px, touch after a 150 ms hold), **tap a piece then tap its place** (or the place first), and the **keyboard** (everything is a button: Tab, Enter or Space). A piece in the wrong place snaps back with the shared gentle feedback (after two tries the right place glows and `onHint` is called once); there is no failure state. Pieces and places are named by where they are ("top left", "bottom middle", `positionName`), and each move is written in a polite live region. When the last piece is in, the whole picture is shown with "You made the apple!" and the child taps **All done**, which completes the activity once with the misses. A puzzle with no picture or an unsupported piece count is skipped kindly.

## Sorting renderer (TKT-055)

`SORTING` (`renderers/SortingRenderer.tsx`): put each thing in the right box. The activity's `config.bins` lists 2 to 4 boxes (`{ key, label }`) and each option of the question is a thing whose `matchGroup` is its box's key (`binsOf`, `itemsOf`; anything else is skipped kindly with a Next button). Each box shows a picture (`binIcon`: the colour swatch or shape glyph from the media tables, or one of fruit, vegetable, land, air and water), its name in words, and a **Hear** button, so a box is never only a colour. The things wait in a shuffled pile (seeded). Play as in matching and puzzles: **drag** a thing to its box (shared `useChildSensors`), **tap a thing then tap its box** (or the box first), or use the **keyboard**. A thing in the wrong box goes back with the shared gentle feedback (after two tries the right box glows and `onHint` is called once); a thing in the right box stays and is written inside the box. When everything is sorted it says so and the child taps **All done**, which completes once with the misses. A new kind of box icon needs a line in `BIN_ICONS`.

Every activity type now has a renderer (a test checks the registry against `ACTIVITY_TYPES`), so the "coming soon" screen is only for a type added in future.

## Saving what the child did (TKT-059)

The player records every finished activity on the server through `AttemptRecorder` (`features/play/lesson/attemptRecorder.ts`); a renderer needs to do nothing except call `onComplete({ misses })` and `onHint()` as the contract says.

- **Start.** When an activity is shown, `POST /children/:childId/attempts` starts an attempt, quietly. An activity with no renderer is skipped and has no attempt.
- **Save.** When the child finishes it, the recorder sends `{ hintsUsed, retries }` (the hints counted by `onHint`, and the `misses` from `onComplete`) to `POST .../attempts/:id/complete`. **Stars are never computed or sent by the app**: the server works them out and the player shows what it returns.
- **Nothing gets in the child's way.** Saving happens in the background while the child moves to the next activity. A failed start is started again when saving; an attempt the server has expired (`409`) is started again and the same result saved to the new one; a failed save stays in memory.
- **Completion screen.** It waits for the saves and then shows "You earned N stars!" with the star meter (the lesson's best stars as the server confirmed them). If something could not be saved it says, with no technical words, "We could not save your stars just now. Your game is safe." with **Try again** (saves what is left) and **Keep playing** (hides the message; the results stay in memory and are tried again at the end of the next play).
- **Fresh screens.** After each saved result the home and category screens' data (`queryKeys.children.categories` and `.progress`) is refreshed, so tiles and lesson ticks update.
- **Play again** starts new attempts (the server abandons any unfinished earlier ones).

## Badges: the reveal, the home row and the shelf (TKT-063)

- **Reveal.** The attempt recorder collects `newRewards` from every saved result (each badge code handed out once). When the lesson ends and the saves are in, the completion screen opens `BadgeReveal` (`features/rewards/BadgeReveal.tsx`) over it: a full-screen dialog with "You earned a badge!", a level 3 celebration, the badge art, its name and words, **Hear it**, and **Hooray!** (or **Next badge** when several were earned, "Badge 1 of 2"). A tap anywhere, the button or Escape moves on, so it can never trap a child; it takes focus; at full motion the badge springs in, at calm it fades, at off it is still with a static glow. A badge earned in a save that had to be retried is revealed after **Try again**. Play again resets it, and a badge is never shown twice (the server reports it only once).
- **Shelf.** `/play/[childId]/rewards` (`RewardsShelf`): "My badges", "You found N of M badges!", a card for each badge: found ones in colour with their name and words, the rest as soft dashed silhouettes named "A badge to find" with the gentle hint "Keep playing to find this one!" (never "locked", "lost" or a failure; a test scans for such words). Tapping a card says its words.
- **Home row.** `BadgePreview` on the child's home shows the newest found badges (or three silhouettes with "Play to find your first badge!") and a big "See all my badges" link; it is silent while loading or on an error, so the home is never held up by it.
- **Badge art.** `features/rewards/BadgeArt.tsx`: an original picture drawn in code for each `iconKey` (seedling, rainbow, rocket, trophy, abc, numbers, palette, paw, toybox, compass, sparkle), using only design-token colours (no raw colour values), with a plain star for an unknown key. A new reward needs a design added there (a test checks every seeded key has one). The picture is decoration (`aria-hidden`); the name and words are always written beside it.
- **A bug found only in the real browser.** `useAudio().play` is a new function on every render and playing a sound re-renders, so an effect that depended on it replayed the chime in a loop and froze the page. The reveal now reads `play` and `onClose` through refs, and a test uses a mock that, like the real hook, returns a new `play` each render and checks the chime plays once per badge.
