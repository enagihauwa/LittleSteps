"use client";

import { useState } from "react";

import {
  CategoryBackground,
  Celebration,
  IdleMascot,
  MascotReaction,
  RevealGroup,
  RevealItem,
} from "@/components/delight";
import { useCelebration } from "@/hooks/useCelebration";
import type { CategoryKey, CelebrationLevel, Reaction } from "@/lib/delight";
import type { MotionLevel } from "@/lib/motion-level";

const LEVELS: CelebrationLevel[] = [1, 2, 3];
const MOTIONS: MotionLevel[] = ["full", "calm", "off"];
const REACTIONS: Reaction[] = ["cheer", "think", "encourage", "sleepy"];
const CATEGORIES: CategoryKey[] = ["alphabet", "numbers", "colours-shapes", "animals", "objects"];

const button =
  "min-h-touch-child w-fit rounded-control bg-brand px-5 font-heading text-kid-body font-bold text-on-brand";

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-heading text-kid-body font-bold">{title}</h3>
      {children}
    </div>
  );
}

/** The delight kit: every celebration level and reaction at the full, calm and off levels. */
export function DelightGallery() {
  const [replay, setReplay] = useState(0);
  const { celebration, celebrate, clear } = useCelebration();
  return (
    <div className="flex flex-col gap-8">
      <button type="button" className={button} onClick={() => setReplay((n) => n + 1)}>
        Replay everything
      </button>

      <Group title="Celebrations: level 1 sparkle, 2 burst, 3 full (full, calm and off)">
        <div className="grid gap-6">
          {LEVELS.map((level) => (
            <div key={level} className="flex flex-wrap items-start gap-6">
              {MOTIONS.map((motion) => (
                <figure key={motion} className="flex flex-col items-center gap-1">
                  <Celebration
                    key={`${level}-${motion}-${replay}`}
                    level={level}
                    previewLevel={motion}
                    size={160}
                  />
                  <figcaption className="text-ui-sm">
                    level {level}, {motion}
                  </figcaption>
                </figure>
              ))}
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {LEVELS.map((level) => (
            <button key={level} type="button" className={button} onClick={() => celebrate(level)}>
              Celebrate level {level} with sound
            </button>
          ))}
        </div>
        {celebration ? (
          <Celebration key={celebration.id} level={celebration.level} onDone={clear} size={160} />
        ) : null}
      </Group>

      <Group title="Mascot reactions (full and calm)">
        <div className="flex flex-wrap gap-6">
          {REACTIONS.map((reaction) =>
            (["full", "calm"] as const).map((motion) => (
              <figure key={`${reaction}-${motion}`} className="flex flex-col items-center gap-1">
                <MascotReaction
                  reaction={reaction}
                  previewLevel={motion}
                  playKey={replay}
                  size="sm"
                />
                <figcaption className="text-ui-sm">
                  {reaction}, {motion}
                </figcaption>
              </figure>
            )),
          )}
        </div>
      </Group>

      <Group title="Floating mascot (tap Pip)">
        <IdleMascot key={replay} />
      </Group>

      <Group title="Category backgrounds (text on a solid panel)">
        <div className="grid gap-4 sm:grid-cols-2">
          {CATEGORIES.map((category) => (
            <CategoryBackground key={`${category}-${replay}`} category={category}>
              <p className="font-heading text-kid-body font-bold">{category}</p>
              <p className="text-fg-muted">Text always sits on a solid panel.</p>
            </CategoryBackground>
          ))}
        </div>
      </Group>

      <Group title="Tile transitions (tiles appear one after another)">
        <RevealGroup key={replay} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {["One", "Two", "Three", "Four"].map((name) => (
            <RevealItem key={name}>
              <p className="rounded-card bg-surface p-4 text-center font-heading text-kid-body font-bold shadow-card">
                {name}
              </p>
            </RevealItem>
          ))}
        </RevealGroup>
      </Group>
    </div>
  );
}
