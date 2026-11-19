"use client";

import type { AnimationItem } from "lottie-web/build/player/lottie_light";
import { useEffect, useRef, useState } from "react";

import { useMotionPreference } from "@/hooks/useMotionPreference";
import {
  ANIMATION_MANIFEST,
  type AnimationEntry,
  type AnimationKey,
} from "@/lib/animation/manifest";
import type { MotionLevel } from "@/lib/motion-level";

type Status = "loading" | "ready" | "failed";

interface CommonProps {
  animationKey: AnimationKey;
  /** Width and height in pixels. */
  size?: number;
  speed?: number;
  /**
   * Looping animations stop on their still frame after this many seconds, so nothing moves on
   * its own for long (docs/DESIGN_SYSTEM.md section 17). Pass Infinity only on a screen that
   * gives the child or grown-up a way to stop it.
   */
  loopSeconds?: number;
  className?: string;
  /** Shows the animation at a chosen level instead of the person's setting. Gallery and tests only. */
  previewLevel?: MotionLevel;
}

type Props =
  | (CommonProps & {
      /** Plays by itself. Give `label` when it means something; leave it out for decoration. */
      trigger?: "auto";
      label?: string;
    })
  | (CommonProps & {
      /** Waits for a tap or key press, then plays once. It is a button, so it needs a name. */
      trigger: "tap";
      label: string;
    });

/**
 * A Lottie animation that is safe for children: the player is loaded only when this component
 * appears (its own lazy chunk, light build with no expression engine, so the strict CSP needs no
 * `unsafe-eval`); it moves only at the "full" motion level; it pauses when scrolled away or the
 * tab is hidden; calm mode and reduced motion show the still frame; and when the file or player
 * cannot load, a static picture stays. It never plays sound.
 */
export function LottieAnimation(props: Props) {
  const { animationKey, size = 160, speed = 1, loopSeconds = 5, className = "" } = props;
  const trigger = props.trigger ?? "auto";
  const entry: AnimationEntry = ANIMATION_MANIFEST[animationKey];
  const { level: preferred } = useMotionPreference();
  const level = props.previewLevel ?? preferred;

  const container = useRef<HTMLDivElement>(null);
  const player = useRef<AnimationItem | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const [tapped, setTapped] = useState(false);

  // Load the player and the file together, only now (never in the initial bundle).
  useEffect(() => {
    let cancelled = false;
    let item: AnimationItem | null = null;
    void (async () => {
      try {
        const [{ default: lottie }, data] = await Promise.all([
          import("lottie-web/build/player/lottie_light"),
          fetch(entry.src).then((response) => {
            if (!response.ok) throw new Error("animation file missing");
            return response.json() as Promise<unknown>;
          }),
        ]);
        if (cancelled || !container.current) return;
        item = lottie.loadAnimation({
          container: container.current,
          renderer: "svg",
          loop: false,
          autoplay: false,
          animationData: data,
        });
        player.current = item;
        setStatus("ready");
      } catch {
        if (!cancelled) setStatus("failed");
      }
    })();
    return () => {
      cancelled = true;
      item?.destroy();
      player.current = null;
    };
  }, [entry.src]);

  // Pause when scrolled out of view.
  useEffect(() => {
    const element = container.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((records) => {
      const last = records[records.length - 1];
      if (last) setInView(last.isIntersecting);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Pause when the tab is hidden.
  useEffect(() => {
    const update = () => setTabVisible(!document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  // Decide what the player is doing.
  const wantsToMove = level === "full" && (trigger === "auto" || tapped);
  const running = wantsToMove && inView && tabVisible;
  useEffect(() => {
    const item = player.current;
    if (status !== "ready" || !item) return;
    item.setSpeed(speed);
    if (!wantsToMove) {
      item.goToAndStop(entry.posterFrame, true);
      return;
    }
    if (!running) {
      item.pause();
      return;
    }
    item.loop = entry.loop;
    item.play();
    if (!entry.loop || !Number.isFinite(loopSeconds)) return;
    const stop = setTimeout(() => item.goToAndStop(entry.posterFrame, true), loopSeconds * 1000);
    return () => clearTimeout(stop);
  }, [status, wantsToMove, running, speed, loopSeconds, entry.loop, entry.posterFrame]);

  const box = { width: size, height: size };
  const art = (
    <>
      {status !== "ready" ? (
        <span
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center"
          style={{ fontSize: size * 0.6 }}
        >
          {entry.fallback}
        </span>
      ) : null}
      <div ref={container} aria-hidden="true" className="size-full" />
    </>
  );

  if (props.trigger === "tap") {
    return (
      <button
        type="button"
        aria-label={props.label}
        onClick={() => {
          setTapped(true);
          if (level === "full") player.current?.goToAndPlay(0, true);
        }}
        className={`relative inline-block cursor-pointer ${className}`}
        style={box}
      >
        {art}
      </button>
    );
  }

  const named = props.label ? { role: "img", "aria-label": props.label } : { "aria-hidden": true };
  return (
    <div {...named} className={`relative inline-block ${className}`} style={box}>
      {art}
    </div>
  );
}
