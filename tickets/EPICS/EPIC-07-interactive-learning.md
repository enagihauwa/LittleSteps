# EPIC 07 — Interactive Learning Experiences (Milestones 4 & 5)

Goal: category-specific learning screens on top of the lesson player. Standard DoD: see [../README.md](../README.md). All renderers implement the TKT-043 contract and pair audio with visible text.

---

**TICKET ID:** TKT-044
**TICKET TITLE:** Flashcard activity renderer
**EPIC:** 07 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-043, TKT-019

**DESCRIPTION / OBJECTIVE:** A generic "see it, hear it" card.
**SCOPE:** `FLASHCARD` renderer: large image, label, play-audio button (auto-plays on tap only), next/previous with big buttons, swipe optional (never required), completion callback after all cards viewed.
**IMPLEMENTATION NOTES:** Variation slots for category-specific cards (TKT-045..049).
**ACCEPTANCE CRITERIA:** Cards display and speak labels; keyboard and touch navigation works; completes after viewing all cards; reduced motion respected.
**TESTING REQUIREMENTS:** RTL tests (navigation, audio called, completion, a11y).
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-045
**TICKET TITLE:** Alphabet learning experience
**EPIC:** 07 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-044, TKT-037

**DESCRIPTION / OBJECTIVE:** Letter learning per brief D.
**SCOPE:** Alphabet card variant: large Uppercase + lowercase pair (early-reader font), tap to hear letter name/sound, object illustration with "A is for Apple" caption and audio, subtle highlight animation; integrates with matching (TKT-052) and picture recognition (TKT-051).
**IMPLEMENTATION NOTES:** Sound vs name: speak letter name then keyword; speech-synthesis pronunciation of single letters can be inconsistent — use SSML-free phonetic text strings from content data.
**ACCEPTANCE CRITERIA:** All 26 letters render with both cases, object and audio; lesson completes through player; visible captions always shown.
**TESTING REQUIREMENTS:** RTL tests for card variant; content-driven test iterating all seeded letters.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-046
**TICKET TITLE:** Numbers and counting experience
**EPIC:** 07 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-044, TKT-038

**DESCRIPTION / OBJECTIVE:** Number recognition and counting per brief E.
**SCOPE:** Number card variant (numeral, word, dot/object group); `COUNTING` renderer: tap each object to count it (spoken "one, two…" with highlight), final number reveal and choose-the-number step; handles 1–20 layouts.
**IMPLEMENTATION NOTES:** Tapped objects can't be double counted; large objects only up to 20 via grid.
**ACCEPTANCE CRITERIA:** Counting speaks and displays each count in order; completion requires counting all; result sent to the player; accessible via keyboard (Enter/Space on objects).
**TESTING REQUIREMENTS:** RTL tests (counting sequence, no double count, completion).
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-047
**TICKET TITLE:** Colours and shapes experience
**EPIC:** 07 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-044, TKT-039

**DESCRIPTION / OBJECTIVE:** Colour and shape learning per brief F.
**SCOPE:** Colour card (large swatch, name, example object), shape card (SVG shape with name and sides count words optional), "find the colour" interaction via picture recognition; patterns/labels as non-colour cues.
**ACCEPTANCE CRITERIA:** All colours/shapes display with name and audio; each colour card has a text/pattern cue; completes via player.
**IMPLEMENTATION NOTES:** Shapes drawn as SVG components shared with puzzles/sorting.
**TESTING REQUIREMENTS:** RTL tests; axe contrast checks of swatches with labels.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-048
**TICKET TITLE:** Animals and sounds experience
**EPIC:** 07 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-044, TKT-040

**DESCRIPTION / OBJECTIVE:** Animal recognition and sounds per brief G.
**SCOPE:** Animal card with image, name, "make the sound" button, onomatopoeia caption, small gentle wiggle animation on sound; visual-only mode when muted.
**ACCEPTANCE CRITERIA:** Each seeded animal shows name, plays sound (or documented fallback) and shows caption; works when audio is muted/unavailable.
**IMPLEMENTATION NOTES:** Respect mute; do not loop sounds.
**TESTING REQUIREMENTS:** RTL tests (sound button, muted state).
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-049
**TICKET TITLE:** Everyday objects experience
**EPIC:** 07 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** S · **DEPENDENCIES:** TKT-044, TKT-041

**DESCRIPTION / OBJECTIVE:** Object browsing across four themes per brief H.
**SCOPE:** Themed object card (image, name, audio), theme headers with icons, body-parts "touch the part" picture-recognition variant.
**ACCEPTANCE CRITERIA:** All four themes browsable via lessons; cards show names and play audio; complete via player.
**IMPLEMENTATION NOTES:** Reuses the flashcard renderer with config.
**TESTING REQUIREMENTS:** RTL tests; content-driven iteration over seeded items.
**DEFINITION OF DONE:** Standard DoD.
