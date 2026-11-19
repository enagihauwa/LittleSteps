"use client";

import { useState } from "react";

import { LottieAnimation } from "@/components/shared/LottieAnimation";
import { ANIMATION_MANIFEST, type AnimationKey } from "@/lib/animation/manifest";

const KEYS = Object.keys(ANIMATION_MANIFEST) as AnimationKey[];

/** Every Lottie animation, live and in its calm form (the still frame), side by side. */
export function LottieGallery() {
  const [replay, setReplay] = useState(0);
  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        onClick={() => setReplay((n) => n + 1)}
        className="min-h-touch-child w-fit rounded-control bg-brand px-5 font-heading text-kid-body font-bold text-on-brand"
      >
        Replay the animations
      </button>
      <div className="grid gap-4 sm:grid-cols-2">
        {KEYS.map((key) => (
          <figure key={key} className="flex flex-col gap-3 rounded-card bg-surface p-4 shadow-card">
            <div className="flex flex-wrap items-center gap-6">
              <figure className="flex flex-col items-center gap-1">
                <LottieAnimation
                  key={`${key}-${replay}`}
                  animationKey={key}
                  label={`${key} animation, playing`}
                  previewLevel="full"
                  size={120}
                />
                <figcaption className="text-ui-sm">full</figcaption>
              </figure>
              <figure className="flex flex-col items-center gap-1">
                <LottieAnimation
                  animationKey={key}
                  label={`${key} animation, still frame`}
                  previewLevel="calm"
                  size={120}
                />
                <figcaption className="text-ui-sm">calm and off: still</figcaption>
              </figure>
            </div>
            <figcaption className="text-kid-body">
              <strong className="block">{key}</strong>
              {ANIMATION_MANIFEST[key].description}
            </figcaption>
          </figure>
        ))}
      </div>
      <div className="flex flex-col items-start gap-2">
        <h3 className="font-heading text-kid-body font-bold">Plays when tapped</h3>
        <LottieAnimation animationKey="star-burst" trigger="tap" label="Pop the star" size={120} />
        <p className="text-ui-sm text-fg-muted">
          A button with a name. With Calm mode on (toggle above) a tap shows the still star.
        </p>
      </div>
    </div>
  );
}
