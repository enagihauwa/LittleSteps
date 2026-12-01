"use client";

import { MEDIA_ASSETS } from "@littlesteps/shared";
import { type ComponentType, type KeyboardEvent, type PointerEvent, useRef, useState } from "react";

import { PageTransition } from "@/components/delight";
import { AudioButton } from "@/components/shared/AudioButton";
import { BigButton, ProgressDots } from "@/components/ui-child";
import { useAudio } from "@/hooks/useAudio";
import { useHydrated } from "@/hooks/useHydrated";

import type { ActivityQuestion, ActivityRendererProps } from "../contract";

/** What a card is shown with. `picture` is null when the card has no picture. */
export interface FlashcardCardProps {
  question: ActivityQuestion;
  picture: { emoji: string; label: string } | null;
  /** Zero-based position and the number of cards. */
  position: number;
  total: number;
}

/**
 * A category-specific card design (TKT-045 to TKT-049): how the card looks, and optionally what
 * is spoken for it (for example a letter's name before its keyword).
 */
export interface CardVariant {
  Card: ComponentType<FlashcardCardProps>;
  /** The words to speak for a card. Defaults to the card's own words. */
  speech?: (question: ActivityQuestion) => string;
}

/**
 * Variants by category: the key is the part of the card's picture key before the dot, for
 * example `alphabet` for `alphabet.apple`. A card with no matching entry uses the plain card.
 */
export type CardVariants = Record<string, CardVariant>;

/** The plain card: a large picture and the words. The picture is decoration; the words carry it. */
export function PlainCard({ question, picture }: FlashcardCardProps) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-card bg-surface p-6 text-center shadow-card">
      {picture ? (
        <span aria-hidden="true" className="text-kid-letter leading-none">
          {picture.emoji}
        </span>
      ) : null}
      <p className="font-heading text-kid-display font-bold">
        {question.prompt ?? picture?.label ?? ""}
      </p>
    </div>
  );
}

const SWIPE_DISTANCE = 60;

/** The words of a card, for speaking: what is written is what is said. */
const wordsOf = (question: ActivityQuestion) =>
  question.prompt ?? MEDIA_ASSETS[question.mediaKey ?? ""]?.label ?? "";

/**
 * The flashcard renderer: "see it, hear it". One big card at a time with its picture and words,
 * a Hear it button, and big Previous and Next buttons (the arrow keys work too, and a swipe is
 * an extra, never required). Nothing is spoken by itself: a sound starts only from a tap, and
 * only the "speak when turning" setting of the activity speaks the next card as the child taps
 * Next or Previous. The activity is complete when the child has been through every card and
 * taps "All done". Cards fade in (calm) or appear at once (off) through the delight kit.
 */
export function FlashcardRenderer({
  activity,
  onComplete,
  cardVariants = {},
}: ActivityRendererProps & { cardVariants?: CardVariants }) {
  const cards = activity.questions;
  const total = cards.length;
  const { play } = useAudio();
  // The cards can arrive in the page before the app has started (TKT-102).
  const hydrated = useHydrated();
  const [index, setIndex] = useState(0);
  const viewed = useRef(new Set([0]));
  const finished = useRef(false);
  const swipeStart = useRef<number | null>(null);
  const speakOnTurn = activity.config["autoSpeak"] === true;
  const variantOf = (question: ActivityQuestion) =>
    question.mediaKey ? cardVariants[question.mediaKey.split(".")[0] ?? ""] : undefined;
  const speechOf = (question: ActivityQuestion) =>
    variantOf(question)?.speech?.(question) ?? wordsOf(question);

  function finish() {
    if (finished.current) return;
    finished.current = true;
    onComplete({ misses: 0 });
  }

  function go(step: 1 | -1) {
    const next = Math.min(total - 1, Math.max(0, index + step));
    if (next === index) return;
    viewed.current.add(next);
    setIndex(next);
    const card = cards[next];
    // Inside the tap, so the browser allows the sound.
    if (speakOnTurn && card) {
      void play({ audioKey: card.audioKey ?? undefined, text: speechOf(card) });
    }
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "ArrowRight") go(1);
    else if (event.key === "ArrowLeft") go(-1);
  }
  function onPointerDown(event: PointerEvent) {
    swipeStart.current = event.clientX;
  }
  function onPointerUp(event: PointerEvent) {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (start === null) return;
    const distance = event.clientX - start;
    if (distance <= -SWIPE_DISTANCE) go(1);
    else if (distance >= SWIPE_DISTANCE) go(-1);
  }

  const card = cards[index];
  if (!card) {
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <p className="font-heading text-kid-title font-bold">There are no cards here yet.</p>
        <BigButton variant="accent" onClick={finish}>
          Next
        </BigButton>
      </div>
    );
  }

  const media = card.mediaKey ? MEDIA_ASSETS[card.mediaKey] : undefined;
  const picture = media ? { emoji: media.emoji, label: media.label } : null;
  const Card = variantOf(card)?.Card ?? PlainCard;
  const last = index === total - 1;
  const caption = speechOf(card);

  return (
    <div
      onKeyDown={onKeyDown}
      className="flex flex-col items-center gap-5"
      data-card={index + 1}
      data-cards={total}
    >
      <ProgressDots total={total} current={index} label={`Card ${index + 1} of ${total}`} />
      <div
        className="w-full max-w-xl touch-pan-y"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (swipeStart.current = null)}
      >
        <PageTransition transitionKey={card.id}>
          <Card question={card} picture={picture} position={index} total={total} />
        </PageTransition>
      </div>
      <AudioButton
        key={card.id}
        caption="Hear it"
        audioKey={card.audioKey ?? undefined}
        text={caption}
      />
      <div className="flex w-full max-w-xl items-center justify-between gap-4">
        <BigButton variant="quiet" disabled={!hydrated || index === 0} onClick={() => go(-1)}>
          Previous
        </BigButton>
        {last ? (
          <BigButton variant="positive" disabled={!hydrated} onClick={finish}>
            All done
          </BigButton>
        ) : (
          <BigButton variant="primary" disabled={!hydrated} onClick={() => go(1)}>
            Next
          </BigButton>
        )}
      </div>
    </div>
  );
}
