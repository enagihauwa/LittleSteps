"use client";

import { useState } from "react";

import { Scene3D } from "@/components/shared/Scene3D";
import { SCENE_META, type SceneKey } from "@/lib/three/scene-meta";

const KEYS = Object.keys(SCENE_META) as SceneKey[];
const NAMES: Record<SceneKey, string> = {
  star: "A spinning golden star",
  shapes: "A sphere, a cube and a cone to turn",
  burst: "A burst of small stars",
};

/** Every 3D scene, live and in its still form, with the instructions for turning it. */
export function SceneGallery() {
  const [shown, setShown] = useState(true);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-ui-sm text-fg-muted">
        Drag a scene to turn it, or focus it and use the arrow keys. With Calm mode on (toggle
        above) the scenes stop moving by themselves but can still be turned. Where WebGL is missing,
        a picture and the written description stay.
      </p>
      <button
        type="button"
        onClick={() => setShown((value) => !value)}
        className="min-h-touch-child w-fit rounded-control bg-brand px-5 font-heading text-kid-body font-bold text-on-brand"
      >
        {shown ? "Remove the scenes" : "Show the scenes"}
      </button>
      <div className="grid gap-4 sm:grid-cols-3">
        {(shown ? KEYS : []).map((key) => (
          <figure
            key={key}
            className="flex flex-col items-center gap-2 rounded-card bg-surface p-4 shadow-card"
          >
            <Scene3D sceneKey={key} label={NAMES[key]} size={200} />
            <figcaption className="text-center text-kid-body">
              <strong className="block">{key}</strong>
              {SCENE_META[key].description}
            </figcaption>
          </figure>
        ))}
      </div>
      {shown ? (
        <figure className="flex flex-col items-center gap-2">
          <Scene3D sceneKey="star" label="The star, still" previewLevel="calm" size={160} />
          <figcaption className="text-ui-sm">calm and off: still, but it can be turned</figcaption>
        </figure>
      ) : null}
    </div>
  );
}
