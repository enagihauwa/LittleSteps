"use client";

import { MEDIA_ASSETS } from "@littlesteps/shared";
import { motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";

import { BigButton } from "@/components/ui-child";
import { useMotionPreference } from "@/hooks/useMotionPreference";

import { FeedbackOverlay } from "../../feedback/FeedbackOverlay";
import { useActivityFeedback } from "../../feedback/useActivityFeedback";
import type { ActivityOption, ActivityQuestion, ActivityRendererProps } from "../contract";
import { seededShuffle } from "./ChoiceRenderer";

/** How long two cards that do not match stay face up before they gently turn back. */
export const TURN_BACK_MS = 1200;

/**
 * The cards of a memory question: every option has a `matchGroup`, each group has exactly two
 * cards, and there are 2 to 8 groups. Returns null otherwise.
 */
export function cardsOf(question: ActivityQuestion): ActivityOption[] | null {
  const counts = new Map<string, number>();
  for (const option of question.options) {
    if (!option.matchGroup) return null;
    counts.set(option.matchGroup, (counts.get(option.matchGroup) ?? 0) + 1);
  }
  const groups = [...counts.values()];
  if (groups.length < 2 || groups.length > 8 || groups.some((n) => n !== 2)) return null;
  return question.options;
}

/** Columns that keep every card big enough to tap: 2 cards in a row of 2, up to 4 across. */
const columnsFor = (cards: number) => (cards <= 4 ? 2 : cards <= 6 ? 3 : 4);

/**
 * The memory game: cards lie face down; turn two, and if they show the same thing they stay face
 * up, otherwise they turn back after a gentle pause. There is no move counter, timer or score.
 * After repeated tries a pair gently glows. The flip is a turn at full motion, a fade at calm and
 * instant at off. Every face shows its picture and its name in words, and what was turned over is
 * announced. Cards are buttons, so Tab and Enter or Space play it. Completes once all pairs are
 * found.
 */
export function MemoryRenderer({ activity, onComplete, onHint }: ActivityRendererProps) {
  const questions = activity.questions;
  const { level } = useMotionPreference();
  const feedback = useActivityFeedback();
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 31));
  const [round, setRound] = useState(0);
  const [up, setUp] = useState<string[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [said, setSaid] = useState("");
  const upNow = useRef<string[]>([]);
  const matchedNow = useRef<string[]>([]);
  const pending = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const totalMisses = useRef(0);
  const finished = useRef(false);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const question = questions[round];
  const options = useMemo(() => (question ? cardsOf(question) : null), [question]);
  const cards = useMemo(
    () => (options ? seededShuffle(options, seed + round) : []),
    [options, seed, round],
  );

  function finish() {
    if (finished.current) return;
    finished.current = true;
    onComplete({ misses: totalMisses.current });
  }
  function nextRound() {
    if (round >= questions.length - 1) {
      finish();
      return;
    }
    setRound(round + 1);
    upNow.current = [];
    matchedNow.current = [];
    pending.current = false;
    setUp([]);
    setMatched([]);
    setSaid("");
    feedback.reset();
  }

  if (!question || !options) {
    // Nothing to play here: never block the child.
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <p className="font-heading text-kid-title font-bold">
          {question ? "Let us skip this one." : "There are no cards here yet."}
        </p>
        <BigButton variant="accent" onClick={question ? nextRound : finish}>
          Next
        </BigButton>
      </div>
    );
  }

  const byId = new Map(cards.map((c) => [c.id, c]));
  const nameOf = (c: ActivityOption) => c.label ?? "a card";
  const pairCount = cards.length / 2;
  // After repeated tries, one pair that is still hidden glows (the first in the layout).
  const hintGroup = feedback.highlightAnswer
    ? (cards.find((c) => !matched.includes(c.matchGroup ?? ""))?.matchGroup ?? null)
    : null;

  function flip(card: ActivityOption) {
    if (pending.current) return;
    if (matchedNow.current.includes(card.matchGroup ?? "")) return;
    if (upNow.current.includes(card.id)) return;
    upNow.current = [...upNow.current, card.id];
    setUp(upNow.current);
    if (upNow.current.length === 1) {
      setSaid(`Turned over: ${nameOf(card)}. Find its pair.`);
      return;
    }
    const first = byId.get(upNow.current[0] as string) as ActivityOption;
    if (first.matchGroup === card.matchGroup) {
      const result = feedback.answer(true);
      totalMisses.current += result.misses;
      feedback.reset();
      matchedNow.current = [...matchedNow.current, card.matchGroup as string];
      setMatched(matchedNow.current);
      upNow.current = [];
      setUp([]);
      setSaid(`A pair! Two ${nameOf(card)}.`);
      if (matchedNow.current.length === pairCount) nextRound();
      return;
    }
    const result = feedback.answer(false);
    if (result.status === "hint") onHint();
    setSaid(`Turned over: ${nameOf(card)}. Not a pair this time. They turn back.`);
    pending.current = true;
    timer.current = setTimeout(() => {
      upNow.current = [];
      pending.current = false;
      setUp([]);
      setSaid("");
    }, TURN_BACK_MS);
  }

  const columns = columnsFor(cards.length);
  const faceSize = columns === 4 ? 40 : 56;

  return (
    <div className="flex w-full max-w-md flex-col items-center gap-4" data-round={round + 1}>
      <h3 className="text-center font-heading text-kid-title font-bold">{question.prompt}</h3>
      <div
        role="group"
        aria-label="Cards"
        className="grid w-full gap-3"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {cards.map((card, i) => {
          const isMatched = matched.includes(card.matchGroup ?? "");
          const faceUp = isMatched || up.includes(card.id);
          const media = card.mediaKey ? MEDIA_ASSETS[card.mediaKey] : undefined;
          const glowing = !faceUp && hintGroup !== null && card.matchGroup === hintGroup;
          return (
            <button
              key={card.id}
              type="button"
              disabled={isMatched}
              aria-label={faceUp ? undefined : `Card ${i + 1}, face down`}
              data-face={faceUp ? "up" : "down"}
              data-matched={isMatched ? "true" : undefined}
              data-hint={glowing ? "true" : undefined}
              onClick={() => flip(card)}
              className={`flex aspect-square min-h-16 cursor-pointer touch-manipulation items-center justify-center rounded-card p-1 shadow-card ${
                isMatched
                  ? "bg-sticker-lime"
                  : faceUp
                    ? "bg-surface"
                    : glowing
                      ? "bg-sticker-lemon ring-8 ring-fg"
                      : "bg-brand text-on-brand"
              }`}
            >
              {faceUp ? (
                <motion.span
                  key="face"
                  initial={
                    level === "off" ? false : { opacity: 0, rotateY: level === "full" ? 90 : 0 }
                  }
                  animate={{ opacity: 1, rotateY: 0 }}
                  transition={{ duration: level === "off" ? 0 : 0.25 }}
                  className="flex flex-col items-center gap-1 font-heading text-kid-body font-bold text-fg"
                >
                  {media ? (
                    <span
                      aria-hidden="true"
                      className="leading-none"
                      style={{ fontSize: faceSize }}
                    >
                      {media.emoji}
                    </span>
                  ) : null}
                  <span>{nameOf(card)}</span>
                  {isMatched ? <span className="sr-only">matched</span> : null}
                </motion.span>
              ) : (
                <span aria-hidden="true" className="font-heading text-kid-display font-bold">
                  ?
                </span>
              )}
            </button>
          );
        })}
      </div>

      <p
        role="status"
        aria-live="polite"
        data-said
        className="min-h-6 text-center font-heading text-kid-body"
      >
        {said}
      </p>
      <FeedbackOverlay feedback={feedback} />
    </div>
  );
}
