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

import { FeedbackOverlay } from "../../feedback/FeedbackOverlay";
import { useActivityFeedback } from "../../feedback/useActivityFeedback";
import type { ActivityRendererProps } from "../contract";
import { seededShuffle } from "./ChoiceRenderer";
import { useChildSensors } from "./dnd";
import { gridFor, isPieceCount, pieceBox, type PieceCount, positionName } from "./puzzleGeometry";

/** The side of the whole picture, in pixels: pieces stay at least 72 px wide even at 9 pieces. */
const SIZE = 216;

/** One part of the picture: the whole picture, shifted so only this cell shows. */
function Cell({
  emoji,
  index,
  pieces,
  faded,
}: {
  emoji: string;
  index: number;
  pieces: PieceCount;
  faded?: boolean;
}) {
  const box = pieceBox(index, pieces, SIZE);
  return (
    <span
      aria-hidden="true"
      className="relative block overflow-hidden"
      style={{ width: box.width, height: box.height, opacity: faded ? 0.22 : 1 }}
    >
      <span
        className="absolute flex items-center justify-center leading-none"
        style={{
          width: SIZE,
          height: SIZE,
          left: box.offsetX,
          top: box.offsetY,
          fontSize: SIZE * 0.78,
          filter: faded ? "grayscale(1)" : undefined,
        }}
      >
        {emoji}
      </span>
    </span>
  );
}

interface PieceProps {
  index: number;
  pieces: PieceCount;
  emoji: string;
  selected: boolean;
  onPick: () => void;
}

function TrayPiece({ index, pieces, emoji, selected, onPick }: PieceProps) {
  const { setNodeRef, listeners, transform, isDragging } = useDraggable({ id: `piece-${index}` });
  const moving = transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined;
  return (
    <button
      ref={setNodeRef}
      type="button"
      aria-pressed={selected}
      aria-label={`Piece ${positionName(index, pieces)}`}
      data-piece={index}
      onClick={onPick}
      {...listeners}
      style={{ transform: moving, zIndex: isDragging ? 20 : undefined }}
      className={`cursor-pointer touch-manipulation overflow-hidden rounded-control bg-surface shadow-card ${selected || isDragging ? "ring-4 ring-fg" : ""}`}
    >
      <Cell emoji={emoji} index={index} pieces={pieces} />
    </button>
  );
}

interface SlotProps {
  index: number;
  pieces: PieceCount;
  emoji: string;
  placed: boolean;
  glowing: boolean;
  selected: boolean;
  onPick: () => void;
}

function Slot({ index, pieces, emoji, placed, glowing, selected, onPick }: SlotProps) {
  const { setNodeRef, isOver } = useDroppable({ id: `slot-${index}`, disabled: placed });
  return (
    <button
      ref={setNodeRef}
      type="button"
      disabled={placed}
      aria-pressed={selected}
      aria-label={
        placed
          ? `${positionName(index, pieces)}: piece placed`
          : `Place for ${positionName(index, pieces)}`
      }
      data-slot={index}
      data-placed={placed ? "true" : undefined}
      data-hint={glowing ? "true" : undefined}
      data-over={isOver ? "true" : undefined}
      onClick={onPick}
      className={`touch-manipulation overflow-hidden ${placed ? "" : "cursor-pointer border-2 border-dashed border-fg"} ${selected ? "ring-4 ring-fg" : ""} ${glowing ? "bg-sticker-lime ring-8 ring-fg" : isOver ? "bg-sticker-lemon" : "bg-surface"}`}
    >
      <Cell emoji={emoji} index={index} pieces={pieces} faded={!placed} />
    </button>
  );
}

/**
 * The puzzle: a picture is cut into 2, 4, 6 or 9 big pieces; the child puts each piece in its
 * place on the faint outline. Three ways to play, as in matching: drag a piece onto its place,
 * tap a piece then tap its place (also the keyboard way: everything is a button), or tap the
 * place first. A piece that does not belong snaps back with the shared gentle feedback (after two
 * tries the right place glows); there is no failure. When the last piece goes in, the whole
 * picture is shown with its name and the child taps "All done". Pieces and places are named by
 * where they are ("top left"), and each move is written on screen and announced.
 */
export function PuzzleRenderer({ activity, onComplete, onHint }: ActivityRendererProps) {
  const questions = activity.questions;
  const feedback = useActivityFeedback();
  const sensors = useChildSensors();
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 31));
  const [round, setRound] = useState(0);
  const [placed, setPlaced] = useState<number[]>([]);
  const [selected, setSelected] = useState<{ kind: "piece" | "slot"; index: number } | null>(null);
  const [lastTried, setLastTried] = useState<number | null>(null);
  const [said, setSaid] = useState("");
  const placedNow = useRef<number[]>([]);
  const selectedNow = useRef<{ kind: "piece" | "slot"; index: number } | null>(null);
  const totalMisses = useRef(0);
  const finished = useRef(false);

  const question = questions[round];
  const pieces = activity.config["pieces"];
  const picture = question?.mediaKey ? MEDIA_ASSETS[question.mediaKey] : undefined;
  const playable = !!question && !!picture && isPieceCount(pieces);
  const trayOrder = useMemo(
    () =>
      playable
        ? seededShuffle(
            Array.from({ length: pieces as number }, (_, i) => i),
            seed + round,
          )
        : [],
    [playable, pieces, seed, round],
  );

  function select(value: { kind: "piece" | "slot"; index: number } | null) {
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
    placedNow.current = [];
    setPlaced([]);
    select(null);
    setLastTried(null);
    setSaid("");
    feedback.reset();
  }

  if (!playable || !picture || !isPieceCount(pieces)) {
    // Nothing to build here: never block the child.
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <p className="font-heading text-kid-title font-bold">
          {question ? "Let us skip this one." : "There is no puzzle here yet."}
        </p>
        <BigButton variant="accent" onClick={question ? nextRound : finish}>
          Next
        </BigButton>
      </div>
    );
  }

  const count: PieceCount = pieces;
  const done = placed.length === count;
  const name = picture.label;
  const where = (i: number) => positionName(i, count);

  /** The one place a piece is tried in a slot, whether by tap or by drag. */
  function attempt(piece: number, slot: number) {
    if (placedNow.current.includes(piece) || placedNow.current.includes(slot)) return;
    const correct = piece === slot;
    const result = feedback.answer(correct);
    select(null);
    if (!correct) {
      setLastTried(piece);
      setSaid(`That piece does not go in the ${where(slot)}. It goes back.`);
      if (result.status === "hint") onHint();
      return;
    }
    totalMisses.current += result.misses;
    feedback.reset();
    placedNow.current = [...placedNow.current, piece];
    setPlaced(placedNow.current);
    setLastTried(null);
    setSaid(
      placedNow.current.length === count
        ? `You made the ${name}!`
        : `The ${where(piece)} piece is in.`,
    );
  }

  function pick(kind: "piece" | "slot", index: number) {
    const current = selectedNow.current;
    if (!current) {
      select({ kind, index });
      setSaid(
        kind === "piece"
          ? `Picked up the ${where(index)} piece. Now tap where it goes.`
          : `Picked the ${where(index)} place. Now tap its piece.`,
      );
      return;
    }
    if (current.kind === kind) {
      if (current.index === index) {
        select(null);
        setSaid("Put back.");
      } else {
        select({ kind, index });
      }
      return;
    }
    if (kind === "slot") attempt(current.index, index);
    else attempt(index, current.index);
  }

  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) {
      setSaid("Put back.");
      return;
    }
    attempt(
      Number(String(active.id).replace("piece-", "")),
      Number(String(over.id).replace("slot-", "")),
    );
  }

  const { cols } = gridFor(count);
  const glowSlot =
    feedback.highlightAnswer && lastTried !== null && !placed.includes(lastTried)
      ? lastTried
      : null;

  return (
    <div className="flex w-full max-w-md flex-col items-center gap-4" data-round={round + 1}>
      <h3 className="text-center font-heading text-kid-title font-bold">{question?.prompt}</h3>

      {done ? (
        <div className="flex flex-col items-center gap-3" data-complete="true">
          <span aria-hidden="true" className="leading-none" style={{ fontSize: SIZE * 0.78 }}>
            {picture.emoji}
          </span>
          <p className="font-heading text-kid-title font-bold">You made the {name}!</p>
          <BigButton variant="positive" onClick={nextRound}>
            All done
          </BigButton>
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={pointerWithin}
          onDragStart={(e) =>
            setSaid(
              `Picked up the ${where(Number(String(e.active.id).replace("piece-", "")))} piece.`,
            )
          }
          onDragEnd={onDragEnd}
          onDragCancel={() => setSaid("Put back.")}
          accessibility={{
            announcements: {
              onDragStart: () => undefined,
              onDragOver: () => undefined,
              onDragEnd: () => undefined,
              onDragCancel: () => undefined,
            },
            screenReaderInstructions: { draggable: "Tap a piece, then tap where it goes." },
          }}
        >
          <div
            role="group"
            aria-label="The picture"
            className="grid"
            style={{ gridTemplateColumns: `repeat(${cols}, auto)`, width: SIZE }}
          >
            {Array.from({ length: count }, (_, i) => (
              <Slot
                key={i}
                index={i}
                pieces={count}
                emoji={picture.emoji}
                placed={placed.includes(i)}
                glowing={glowSlot === i}
                selected={selected?.kind === "slot" && selected.index === i}
                onPick={() => pick("slot", i)}
              />
            ))}
          </div>

          <div
            role="group"
            aria-label="Pieces to place"
            className="flex flex-wrap justify-center gap-3"
          >
            {trayOrder
              .filter((i) => !placed.includes(i))
              .map((i) => (
                <TrayPiece
                  key={i}
                  index={i}
                  pieces={count}
                  emoji={picture.emoji}
                  selected={selected?.kind === "piece" && selected.index === i}
                  onPick={() => pick("piece", i)}
                />
              ))}
          </div>
        </DndContext>
      )}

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
