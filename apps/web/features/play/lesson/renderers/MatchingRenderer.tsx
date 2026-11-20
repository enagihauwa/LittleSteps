"use client";

import {
  DndContext,
  type DragEndEvent,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { MEDIA_ASSETS } from "@littlesteps/shared";
import { useMemo, useRef, useState } from "react";

import { BigButton } from "@/components/ui-child";

import { FeedbackOverlay } from "../../feedback/FeedbackOverlay";
import { useActivityFeedback } from "../../feedback/useActivityFeedback";
import type { ActivityOption, ActivityQuestion, ActivityRendererProps } from "../contract";
import { seededShuffle } from "./ChoiceRenderer";

export interface Pair {
  group: string;
  left: ActivityOption;
  right: ActivityOption;
}

/**
 * The pairs of a matching question: every option has a `matchGroup` and each group has exactly
 * two options. The first of each group goes on the left (what the child picks up), the second
 * on the right (where it goes). Returns null when the question is not a valid set of 2 to 6 pairs.
 */
export function pairsOf(question: ActivityQuestion): Pair[] | null {
  const groups = new Map<string, ActivityOption[]>();
  for (const option of question.options) {
    if (!option.matchGroup) return null;
    groups.set(option.matchGroup, [...(groups.get(option.matchGroup) ?? []), option]);
  }
  const pairs: Pair[] = [];
  for (const [group, items] of groups) {
    if (items.length !== 2) return null;
    pairs.push({ group, left: items[0] as ActivityOption, right: items[1] as ActivityOption });
  }
  return pairs.length >= 2 && pairs.length <= 6 ? pairs : null;
}

type Side = "left" | "right";

interface ItemProps {
  option: ActivityOption;
  side: Side;
  matchedNumber: number | null;
  selected: boolean;
  glowing: boolean;
  onPick: () => void;
}

function MatchItem({ option, side, matchedNumber, selected, glowing, onPick }: ItemProps) {
  const matched = matchedNumber !== null;
  const drag = useDraggable({ id: option.id, disabled: side !== "left" || matched });
  const drop = useDroppable({ id: option.id, disabled: side !== "right" || matched });
  const media = option.mediaKey ? MEDIA_ASSETS[option.mediaKey] : undefined;
  const moving = drag.transform
    ? `translate3d(${drag.transform.x}px, ${drag.transform.y}px, 0)`
    : undefined;

  return (
    <button
      ref={side === "left" ? drag.setNodeRef : drop.setNodeRef}
      type="button"
      disabled={matched}
      aria-pressed={selected}
      data-side={side}
      data-matched={matched ? matchedNumber : undefined}
      data-hint={glowing ? "true" : undefined}
      data-over={side === "right" && drop.isOver ? "true" : undefined}
      onClick={onPick}
      {...(side === "left" && !matched ? drag.listeners : {})}
      style={{ transform: moving, zIndex: drag.isDragging ? 20 : undefined }}
      className={`relative flex min-h-24 w-full cursor-pointer touch-manipulation flex-col items-center justify-center gap-1 rounded-card p-3 font-heading text-kid-body font-bold text-fg shadow-card select-none ${
        matched
          ? "bg-sticker-lime"
          : selected || drag.isDragging
            ? "bg-sticker-lemon ring-4 ring-fg"
            : glowing
              ? "bg-sticker-lime ring-8 ring-fg"
              : drop.isOver
                ? "bg-sticker-lemon"
                : "bg-surface"
      }`}
    >
      {media ? (
        <span aria-hidden="true" className="leading-none" style={{ fontSize: 44 }}>
          {media.emoji}
        </span>
      ) : null}
      <span>{option.label}</span>
      {matched ? (
        <>
          <span
            aria-hidden="true"
            className="absolute top-1 right-2 font-heading text-kid-body font-bold"
          >
            ✓ {matchedNumber}
          </span>
          <span className="sr-only">matched</span>
        </>
      ) : null}
    </button>
  );
}

/**
 * The matching game: join each item on the left to its partner on the right. There are three
 * ways, all always available: drag an item to its partner (mouse or touch; a wrong drop just
 * snaps back), tap an item and then tap its partner (the way most toddlers and keyboard users
 * will play: the items are real buttons, so Tab and Enter or Space work), or tap in the other
 * order. Wrong tries use the shared gentle feedback (retry, then a glowing hint, then the answer
 * is shown); a matched pair is locked and shows the same number on both items (not only colour).
 * What is picked up and matched is written on screen and announced. The activity completes once
 * every pair is matched.
 */
export function MatchingRenderer({ activity, onComplete, onHint }: ActivityRendererProps) {
  const questions = activity.questions;
  const feedback = useActivityFeedback();
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 31));
  const [round, setRound] = useState(0);
  const [matched, setMatched] = useState<string[]>([]);
  const [selected, setSelectedState] = useState<{ side: Side; id: string } | null>(null);
  const [lastTried, setLastTried] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const totalMisses = useRef(0);
  const matchedNow = useRef<string[]>([]);
  // Mirrors `selected` so two taps in one frame each see the result of the one before.
  const selectedNow = useRef<{ side: Side; id: string } | null>(null);
  const finished = useRef(false);

  const question = questions[round];
  const pairs = useMemo(() => (question ? pairsOf(question) : null), [question]);
  const rightOrder = useMemo(
    () => (pairs ? seededShuffle(pairs, seed + round) : []),
    [pairs, seed, round],
  );

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
  );

  function setSelected(value: { side: Side; id: string } | null) {
    selectedNow.current = value;
    setSelectedState(value);
  }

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
    setMatched([]);
    matchedNow.current = [];
    setSelected(null);
    setLastTried(null);
    setSaid("");
    feedback.reset();
  }

  if (!question || !pairs) {
    // Nothing to match here: never block the child.
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <p className="font-heading text-kid-title font-bold">
          {question ? "Let us skip this one." : "There is nothing to match here yet."}
        </p>
        <BigButton variant="accent" onClick={question ? nextRound : finish}>
          Next
        </BigButton>
      </div>
    );
  }

  const byId = new Map(pairs.flatMap((p) => [[p.left.id, p] as const, [p.right.id, p] as const]));
  const labelOf = (o: ActivityOption) => o.label ?? "this";

  /** The one place a match is tried, whether by tap or by drag. */
  function attempt(leftId: string, rightId: string) {
    const left = byId.get(leftId);
    const right = byId.get(rightId);
    if (!left || !right) return;
    if (matchedNow.current.includes(left.group) || matchedNow.current.includes(right.group)) return;
    const correct = left.group === right.group;
    const result = feedback.answer(correct);
    setSelected(null);
    if (!correct) {
      setLastTried(left.group);
      setSaid(`${labelOf(left.left)} does not go with ${labelOf(right.right)}. It goes back.`);
      if (result.status === "hint") onHint();
      return;
    }
    totalMisses.current += result.misses;
    feedback.reset();
    matchedNow.current = [...matchedNow.current, left.group];
    setMatched(matchedNow.current);
    setLastTried(null);
    setSaid(`Matched ${labelOf(left.left)} with ${labelOf(left.right)}.`);
    if (matchedNow.current.length === pairs!.length) nextRound();
  }

  function pick(side: Side, option: ActivityOption) {
    const current = selectedNow.current;
    if (!current) {
      setSelected({ side, id: option.id });
      setSaid(`Picked up ${labelOf(option)}. Now tap its match.`);
      return;
    }
    if (current.id === option.id) {
      setSelected(null);
      setSaid("Put back.");
      return;
    }
    if (current.side === side) {
      setSelected({ side, id: option.id });
      setSaid(`Picked up ${labelOf(option)}. Now tap its match.`);
      return;
    }
    if (side === "right") attempt(current.id, option.id);
    else attempt(option.id, current.id);
  }

  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) {
      setSaid("Put back.");
      return;
    }
    attempt(String(active.id), String(over.id));
  }

  const numberOf = (group: string) => {
    const at = matched.indexOf(group);
    return at < 0 ? null : at + 1;
  };
  const glowGroup = feedback.highlightAnswer ? lastTried : null;

  return (
    <div className="flex w-full max-w-md flex-col items-center gap-4" data-round={round + 1}>
      <h3 className="text-center font-heading text-kid-title font-bold">{question.prompt}</h3>
      <p className="text-center font-heading text-kid-body">
        Tap an item, then tap its match. You can drag too.
      </p>

      <DndContext
        sensors={sensors}
        collisionDetection={pointerWithin}
        onDragStart={(e) => {
          const p = byId.get(String(e.active.id));
          if (p) setSaid(`Picked up ${labelOf(p.left)}.`);
        }}
        onDragEnd={onDragEnd}
        onDragCancel={() => setSaid("Put back.")}
        accessibility={{
          announcements: {
            onDragStart: () => undefined,
            onDragOver: () => undefined,
            onDragEnd: () => undefined,
            onDragCancel: () => undefined,
          },
          screenReaderInstructions: {
            draggable: "Tap an item, then tap its match.",
          },
        }}
      >
        <div
          className="grid w-full grid-cols-2 gap-x-6 gap-y-3"
          role="group"
          aria-label="Items to match"
        >
          <ul className="flex flex-col gap-3" aria-label="Pick these up">
            {pairs.map((p) => (
              <li key={p.left.id}>
                <MatchItem
                  option={p.left}
                  side="left"
                  matchedNumber={numberOf(p.group)}
                  selected={selected?.id === p.left.id}
                  glowing={false}
                  onPick={() => pick("left", p.left)}
                />
              </li>
            ))}
          </ul>
          <ul className="flex flex-col gap-3" aria-label="Match with these">
            {rightOrder.map((p) => (
              <li key={p.right.id}>
                <MatchItem
                  option={p.right}
                  side="right"
                  matchedNumber={numberOf(p.group)}
                  selected={selected?.id === p.right.id}
                  glowing={glowGroup === p.group && numberOf(p.group) === null}
                  onPick={() => pick("right", p.right)}
                />
              </li>
            ))}
          </ul>
        </div>
      </DndContext>

      <p
        role="status"
        aria-live="polite"
        data-said
        className="min-h-6 text-center font-heading text-kid-body"
      >
        {said}
      </p>
      <p className="font-heading text-kid-body text-fg-muted">
        Matched {matched.length} of {pairs.length}
      </p>
      <FeedbackOverlay feedback={feedback} />
    </div>
  );
}
