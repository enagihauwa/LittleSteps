"use client";

import { type KeyboardEvent, type PointerEvent, useEffect, useId, useRef, useState } from "react";

import { useMotionPreference } from "@/hooks/useMotionPreference";
import type { MotionLevel } from "@/lib/motion-level";
import { detectWebGL, isLowPower, maxFps, pixelRatioCap } from "@/lib/three/capabilities";
import type { Runtime } from "@/lib/three/runtime";
import { SCENE_META, type SceneKey } from "@/lib/three/scene-meta";

type Status = "loading" | "ready" | "fallback";

interface Props {
  sceneKey: SceneKey;
  /** The name of the 3D view for assistive technology (what it shows, in a few words). */
  label: string;
  /** Width and height in pixels. */
  size?: number;
  className?: string;
  /** Shows the scene at a chosen motion level instead of the person's setting. Gallery and tests only. */
  previewLevel?: MotionLevel;
}

const KEY_STEP = 0.3;
const DRAG_SPEED = 0.01;

/**
 * An interactive 3D accent (a star to spin, shapes to turn). Three.js is loaded only when this
 * appears (its own lazy chunk, and only on a device with WebGL); the scene turns by touch, mouse
 * and the arrow keys; motion by itself happens only at the "full" level (calm and off show a
 * still scene that still turns when the person turns it); it pauses off-screen and in a hidden
 * tab; weak devices get simpler materials, a lower pixel ratio and frame rate; everything is
 * freed on unmount. If WebGL is missing, the context is lost, or anything fails, a 2D picture
 * and the written description stay. 3D is never needed to finish an activity.
 */
export function Scene3D({ sceneKey, label, size = 220, className = "", previewLevel }: Props) {
  const meta = SCENE_META[sceneKey];
  const { level: preferred } = useMotionPreference();
  const level = previewLevel ?? preferred;
  const hintId = useId();

  const canvas = useRef<HTMLCanvasElement>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const runtime = useRef<Runtime | null>(null);
  const dragging = useRef<{ x: number; y: number } | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);

  // Check for WebGL first (cheap), and only then load Three.js and build the scene.
  useEffect(() => {
    let cancelled = false;
    let created: Runtime | null = null;
    if (!detectWebGL()) {
      // Nothing to load: show the 2D picture straight away.
      void Promise.resolve().then(() => !cancelled && setStatus("fallback"));
      return () => {
        cancelled = true;
      };
    }
    void (async () => {
      try {
        const [{ createRuntime }, { SCENE_BUILDERS }] = await Promise.all([
          import("@/lib/three/runtime"),
          import("@/lib/three/scenes"),
        ]);
        if (cancelled || !canvas.current) return;
        const lowPower = isLowPower();
        created = createRuntime({
          canvas: canvas.current,
          build: () => SCENE_BUILDERS[sceneKey]({ lowPower }),
          size,
          pixelRatio: pixelRatioCap(window.devicePixelRatio, lowPower),
          maxFps: maxFps(lowPower),
          onContextLost: () => {
            created?.dispose();
            runtime.current = null;
            if (!cancelled) setStatus("fallback");
          },
        });
        runtime.current = created;
        setStatus("ready");
      } catch {
        created?.dispose();
        runtime.current = null;
        if (!cancelled) setStatus("fallback");
      }
    })();
    return () => {
      cancelled = true;
      created?.dispose();
      runtime.current = null;
    };
  }, [sceneKey, size]);

  useEffect(() => {
    const element = wrapper.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((records) => {
      const last = records[records.length - 1];
      if (last) setInView(last.isIntersecting);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const update = () => setTabVisible(!document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  // Full motion draws continuously; calm and off draw only when the person turns the scene.
  useEffect(() => {
    const active = runtime.current;
    if (status !== "ready" || !active) return;
    active.setAnimating(level === "full");
    active.setRunning(inView && tabVisible);
  }, [status, level, inView, tabVisible]);

  const turn = (yaw: number, pitch: number) => runtime.current?.rotate(yaw, pitch);

  const onKeyDown = (event: KeyboardEvent) => {
    const steps: Record<string, [number, number]> = {
      ArrowLeft: [-KEY_STEP, 0],
      ArrowRight: [KEY_STEP, 0],
      ArrowUp: [0, -KEY_STEP],
      ArrowDown: [0, KEY_STEP],
    };
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    turn(step[0], step[1]);
  };
  const onPointerDown = (event: PointerEvent) => {
    dragging.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent) => {
    const start = dragging.current;
    if (!start) return;
    turn((event.clientX - start.x) * DRAG_SPEED, (event.clientY - start.y) * DRAG_SPEED);
    dragging.current = { x: event.clientX, y: event.clientY };
  };
  const endDrag = () => {
    dragging.current = null;
  };

  const showFallback = status !== "ready";
  return (
    <div
      ref={wrapper}
      role="group"
      aria-roledescription="3D view"
      aria-label={label}
      aria-describedby={hintId}
      tabIndex={status === "ready" ? 0 : undefined}
      onKeyDown={onKeyDown}
      className={`relative inline-block rounded-card ${className}`}
      style={{ width: size, height: size }}
    >
      {showFallback ? (
        <span
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center"
          style={{ fontSize: size * 0.5 }}
        >
          {meta.fallback}
        </span>
      ) : null}
      <canvas
        ref={canvas}
        aria-hidden="true"
        width={size}
        height={size}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className={`size-full touch-pan-y ${showFallback ? "invisible" : ""}`}
      />
      <span id={hintId} className="sr-only">
        {meta.description}
        {status === "ready" ? " Turn it with the arrow keys, or by dragging." : ""}
      </span>
    </div>
  );
}
