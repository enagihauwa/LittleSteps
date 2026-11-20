"use client";

import {
  DndContext,
  type DragEndEvent,
  pointerWithin,
  useDraggable,
  useDroppable,
} from "@dnd-kit/core";
import { MEDIA_ASSETS } from "@littlesteps/shared";
import { useMemo, useRef, useState } from "react";

import { BigButton } from "@/components/ui-child";
import { useAudio } from "@/hooks/useAudio";

import { FeedbackOverlay } from "../../feedback/FeedbackOverlay";
import { useActivityFeedback } from "../../feedback/useActivityFeedback";
import type { ActivityOption, ActivityQuestion, ActivityRendererProps } from "../contract";
import { seededShuffle } from "./ChoiceRenderer";
import { useChildSensors } from "./dnd";

export interface Bin {
  key: string;
  label: string;
}

/** Icons for bins that are not a colour or a shape (those come from the media tables). */
const BIN_ICONS: Record<string, string> = {
  fruit: "🍎",
  vegetable: "🥕",
  land: "🛣️",
  air: "☁️",
  water: "🌊",
};

/** The little picture on a bin, so a bin is never only a colour: a swatch, a shape or an icon. */
export function binIcon(key: string): string {
  return (
    MEDIA_ASSETS[`colours.${key}`]?.emoji ??
    MEDIA_ASSETS[`shapes.${key}`]?.emoji ??
    BIN_ICONS[key] ??
    "📦"
  );
}

/** The bins from an activity's config (2 to 4 with a key and a label each), or null. */
export function binsOf(config: Record<string, unknown>): Bin[] | null {
  const raw = config["bins"];
  if (!Array.isArray(raw) || raw.length < 2 || raw.length > 4) return null;
  const bins: Bin[] = [];
  for (const b of raw) {
    const bin = b as { key?: unknown; label?: unknown };
    if (typeof bin.key !== "string" || typeof bin.label !== "string") return null;
    bins.push({ key: bin.key, label: bin.label });
  }
  return new Set(bins.map((b) => b.key)).size === bins.length ? bins : null;
}

/** A question can be sorted when every item belongs to one of the bins (by `matchGroup`). */
export function itemsOf(question: ActivityQuestion, bins: Bin[]): ActivityOption[] | null {
  const keys = new Set(bins.map((b) => b.key));
  if (question.options.length < 2) return null;
  return question.options.every((o) => o.matchGroup && keys.has(o.matchGroup) && o.label)
    ? question.options
    : null;
}

function PileItem({
  option,
  selected,
  onPick,
}: {
  option: ActivityOption;
  selected: boolean;
  onPick: () => void;
}) {
  const { setNodeRef, listeners, transform, isDragging } = useDraggable({ id: option.id });
  const media = option.mediaKey ? MEDIA_ASSETS[option.mediaKey] : undefined;
  const moving = transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined;
  return (
    <button
      ref={setNodeRef}
      type="button"
      aria-pressed={selected}
      data-item={option.id}
      onClick={onPick}
      {...listeners}
      style={{ transform: moving, zIndex: isDragging ? 20 : undefined }}
      className={`flex min-h-24 min-w-24 cursor-pointer touch-manipulation flex-col items-center justify-center gap-1 rounded-card p-2 font-heading text-kid-body font-bold text-fg shadow-card select-none ${selected || isDragging ? "bg-sticker-lemon ring-4 ring-fg" : "bg-surface"}`}
    >
      {media ? (
        <span aria-hidden="true" className="leading-none" style={{ fontSize: 44 }}>
          {media.emoji}
        </span>
      ) : null}
      <span>{option.label}</span>
    </button>
  );
}

function BinBox({
  bin,
  inside,
  selected,
  glowing,
  onPick,
}: {
  bin: Bin;
  inside: ActivityOption[];
  selected: boolean;
  glowing: boolean;
  onPick: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `bin-${bin.key}` });
  const { play } = useAudio();
  return (
    <div className="flex items-stretch gap-2">
      <button
        ref={setNodeRef}
        type="button"
        aria-pressed={selected}
        aria-label={`${bin.label} box`}
        data-bin={bin.key}
        data-hint={glowing ? "true" : undefined}
        data-over={isOver ? "true" : undefined}
        onClick={onPick}
        className={`flex min-h-28 flex-1 cursor-pointer touch-manipulation flex-col items-start justify-center gap-2 rounded-card border-4 border-dashed border-fg p-3 text-left ${glowing ? "bg-sticker-lime ring-8 ring-fg" : isOver || selected ? "bg-sticker-lemon" : "bg-surface"}`}
      >
        <span className="flex items-center gap-2 font-heading text-kid-title font-bold text-fg">
          <span aria-hidden="true" className="leading-none" style={{ fontSize: 36 }}>
            {binIcon(bin.key)}
          </span>
          {bin.label}
        </span>
        {inside.length > 0 ? (
          <span className="flex flex-wrap gap-2" data-inside={bin.key}>
            {inside.map((o) => (
              <span
                key={o.id}
                className="flex items-center gap-1 rounded-control bg-sticker-lime px-2 font-heading text-kid-body font-bold text-fg"
              >
                <span aria-hidden="true">
                  {o.mediaKey ? MEDIA_ASSETS[o.mediaKey]?.emoji : null}
                </span>
                {o.label}
              </span>
            ))}
          </span>
        ) : null}
      </button>
      <button
        type="button"
        aria-label={`Hear ${bin.label}`}
        onClick={() => void play({ text: bin.label })}
        className="min-h-touch-child min-w-touch-child cursor-pointer touch-manipulation rounded-card bg-accent font-heading text-kid-title font-bold text-on-accent shadow-card"
      >
        <span aria-hidden="true">🔊</span>
      </button>
    </div>
  );
}

/**
 * The sorting game: put each thing in the right box (by colour, shape, fruit or vegetable, land
 * air or water). Each box has a picture, its name in words and a button to hear it, so a box is
 * never only a colour. Three ways to play, as in matching: drag a thing to its box, tap a thing
 * then tap its box (or the box first), or use the keyboard (everything is a button). A thing in
 * the wrong box goes back with the shared gentle feedback (after two tries the right box glows);
 * a thing in the right box stays there, written inside the box. When everything is sorted the
 * child taps "All done".
 */
export function SortingRenderer({ activity, onComplete, onHint }: ActivityRendererProps) {
  const questions = activity.questions;
  const feedback = useActivityFeedback();
  const sensors = useChildSensors();
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 31));
  const [round, setRound] = useState(0);
  const [sorted, setSorted] = useState<string[]>([]);
  const [selected, setSelected] = useState<{ kind: "item" | "bin"; id: string } | null>(null);
  const [lastTried, setLastTried] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const sortedNow = useRef<string[]>([]);
  const selectedNow = useRef<{ kind: "item" | "bin"; id: string } | null>(null);
  const totalMisses = useRef(0);
  const finished = useRef(false);

  const question = questions[round];
  const bins = useMemo(() => binsOf(activity.config), [activity.config]);
  const items = useMemo(
    () => (question && bins ? itemsOf(question, bins) : null),
    [question, bins],
  );
  const pile = useMemo(
    () => (items ? seededShuffle(items, seed + round) : []),
    [items, seed, round],
  );

  function select(value: { kind: "item" | "bin"; id: string } | null) {
    selectedNow.current = value;
    setSelected(value);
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
    sortedNow.current = [];
    setSorted([]);
    select(null);
    setLastTried(null);
    setSaid("");
    feedback.reset();
  }

  if (!question || !bins || !items) {
    // Nothing to sort here: never block the child.
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <p className="font-heading text-kid-title font-bold">
          {question ? "Let us skip this one." : "There is nothing to sort here yet."}
        </p>
        <BigButton variant="accent" onClick={question ? nextRound : finish}>
          Next
        </BigButton>
      </div>
    );
  }

  const byId = new Map(items.map((o) => [o.id, o]));
  const binLabel = (key: string) => bins.find((b) => b.key === key)?.label ?? key;
  const done = sorted.length === items.length;
  const glowBin =
    feedback.highlightAnswer && lastTried && !sorted.includes(lastTried)
      ? (byId.get(lastTried)?.matchGroup ?? null)
      : null;

  /** The one place an item is tried in a box, whether by tap or by drag. */
  function attempt(itemId: string, binKey: string) {
    const item = byId.get(itemId);
    if (!item || sortedNow.current.includes(itemId)) return;
    const correct = item.matchGroup === binKey;
    const result = feedback.answer(correct);
    select(null);
    if (!correct) {
      setLastTried(itemId);
      setSaid(`${item.label} does not go in the ${binLabel(binKey)} box. It goes back.`);
      if (result.status === "hint") onHint();
      return;
    }
    totalMisses.current += result.misses;
    feedback.reset();
    sortedNow.current = [...sortedNow.current, itemId];
    setSorted(sortedNow.current);
    setLastTried(null);
    setSaid(
      sortedNow.current.length === items!.length
        ? "Everything is sorted!"
        : `${item.label} is in the ${binLabel(binKey)} box.`,
    );
  }

  function pick(kind: "item" | "bin", id: string) {
    const current = selectedNow.current;
    if (!current) {
      select({ kind, id });
      setSaid(
        kind === "item"
          ? `Picked up ${byId.get(id)?.label}. Now tap its box.`
          : `Picked the ${binLabel(id)} box. Now tap a thing for it.`,
      );
      return;
    }
    if (current.kind === kind) {
      if (current.id === id) {
        select(null);
        setSaid("Put back.");
      } else {
        select({ kind, id });
      }
      return;
    }
    if (kind === "bin") attempt(current.id, id);
    else attempt(id, current.id);
  }

  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) {
      setSaid("Put back.");
      return;
    }
    attempt(String(active.id), String(over.id).replace("bin-", ""));
  }

  return (
    <div className="flex w-full max-w-md flex-col items-center gap-4" data-round={round + 1}>
      <h3 className="text-center font-heading text-kid-title font-bold">{question.prompt}</h3>
      <p className="text-center font-heading text-kid-body">
        Tap a thing, then tap its box. You can drag too.
      </p>

      <DndContext
        sensors={sensors}
        collisionDetection={pointerWithin}
        onDragStart={(e) => setSaid(`Picked up ${byId.get(String(e.active.id))?.label}.`)}
        onDragEnd={onDragEnd}
        onDragCancel={() => setSaid("Put back.")}
        accessibility={{
          announcements: {
            onDragStart: () => undefined,
            onDragOver: () => undefined,
            onDragEnd: () => undefined,
            onDragCancel: () => undefined,
          },
          screenReaderInstructions: { draggable: "Tap a thing, then tap its box." },
        }}
      >
        {done ? null : (
          <div
            role="group"
            aria-label="Things to sort"
            className="flex flex-wrap justify-center gap-3"
          >
            {pile
              .filter((o) => !sorted.includes(o.id))
              .map((o) => (
                <PileItem
                  key={o.id}
                  option={o}
                  selected={selected?.kind === "item" && selected.id === o.id}
                  onPick={() => pick("item", o.id)}
                />
              ))}
          </div>
        )}

        <div role="group" aria-label="Boxes" className="flex w-full flex-col gap-3">
          {bins.map((bin) => (
            <BinBox
              key={bin.key}
              bin={bin}
              inside={items.filter((o) => o.matchGroup === bin.key && sorted.includes(o.id))}
              selected={selected?.kind === "bin" && selected.id === bin.key}
              glowing={glowBin === bin.key}
              onPick={() => pick("bin", bin.key)}
            />
          ))}
        </div>
      </DndContext>

      {done ? (
        <BigButton variant="positive" onClick={nextRound}>
          All done
        </BigButton>
      ) : null}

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
