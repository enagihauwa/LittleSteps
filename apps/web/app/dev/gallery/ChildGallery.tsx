"use client";

import { useState } from "react";

import { AudioButton } from "@/components/shared/AudioButton";
import { SoundToggle } from "@/components/shared/SoundToggle";
import {
  BigButton,
  type BigButtonVariant,
  Mascot,
  type MascotExpression,
  ProgressDots,
  StarMeter,
  TileCard,
} from "@/components/ui-child";
import { useMotionPreference } from "@/hooks/useMotionPreference";

import { ChildPalette } from "./ChildPalette";
import { DelightGallery } from "./DelightGallery";
import { LottieGallery } from "./LottieGallery";
import { SceneGallery } from "./SceneGallery";

const VARIANTS: BigButtonVariant[] = ["primary", "accent", "positive", "quiet"];
const EXPRESSIONS: MascotExpression[] = ["happy", "cheer", "thinking", "sleepy"];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-heading text-kid-title font-bold">{title}</h2>
      {children}
    </section>
  );
}

/** Child components, shown inside the child theme exactly as a child would meet them. */
export function ChildGallery() {
  const { calmMode, setCalmMode } = useMotionPreference();
  const [tapped, setTapped] = useState(0);
  const [step, setStep] = useState(1);
  const [replay, setReplay] = useState(0);

  return (
    <div
      data-theme="child"
      className="flex flex-col gap-10 rounded-card bg-page p-6 text-fg font-body shadow-card"
    >
      <label className="flex items-center gap-3 text-kid-body">
        <input
          type="checkbox"
          className="size-6"
          checked={calmMode}
          onChange={(event) => setCalmMode(event.target.checked)}
        />
        Calm mode (reduce movement)
      </label>

      <Section title="BigButton">
        <div className="flex flex-wrap items-center gap-4">
          {VARIANTS.map((variant) => (
            <BigButton key={variant} variant={variant} onClick={() => setTapped((n) => n + 1)}>
              {variant}
            </BigButton>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <BigButton size="lg" onClick={() => setTapped((n) => n + 1)}>
            Large
          </BigButton>
          <BigButton icon="★" variant="accent" onClick={() => setTapped((n) => n + 1)}>
            With icon
          </BigButton>
          <BigButton
            icon="▶"
            label="Play"
            variant="positive"
            onClick={() => setTapped((n) => n + 1)}
          />
          <BigButton disabled>Disabled</BigButton>
        </div>
        <p className="text-kid-body" aria-live="polite">
          Buttons tapped: {tapped}
        </p>
      </Section>

      <Section title="TileCard">
        <div id="tiles" className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <TileCard
            tone="alphabet"
            icon="Aa"
            title="Alphabet"
            stars={3}
            href="/dev/gallery#tiles"
          />
          <TileCard
            tone="numbers"
            icon="123"
            title="Numbers"
            stars={2}
            onClick={() => setTapped((n) => n + 1)}
          />
          <TileCard
            tone="colours-shapes"
            icon="🔺"
            title="Colours"
            stars={1}
            onClick={() => setTapped((n) => n + 1)}
          />
          <TileCard
            tone="animals"
            icon="🐶"
            title="Animals"
            stars={0}
            onClick={() => setTapped((n) => n + 1)}
          />
          <TileCard
            tone="objects"
            icon="🍎"
            title="Objects"
            onClick={() => setTapped((n) => n + 1)}
          />
          <TileCard icon="⭐" title="Neutral" onClick={() => setTapped((n) => n + 1)} />
        </div>
      </Section>

      <Section title="StarMeter">
        <div className="flex flex-wrap items-center gap-6">
          {[0, 1, 2, 3].map((value) => (
            <StarMeter key={`${value}-${replay}`} value={value} size="lg" animate={replay > 0} />
          ))}
          <StarMeter value={2} size="md" />
          <StarMeter value={2} size="sm" />
        </div>
        <div>
          <BigButton variant="quiet" onClick={() => setReplay((n) => n + 1)}>
            Replay star animation
          </BigButton>
        </div>
      </Section>

      <Section title="ProgressDots">
        <ProgressDots total={5} current={step - 1} />
        <div className="flex gap-4">
          <BigButton
            icon="◀"
            label="Previous activity"
            variant="quiet"
            disabled={step === 1}
            onClick={() => setStep((n) => Math.max(1, n - 1))}
          />
          <BigButton
            icon="▶"
            label="Next activity"
            variant="quiet"
            disabled={step === 5}
            onClick={() => setStep((n) => Math.min(5, n + 1))}
          />
        </div>
      </Section>

      <Section title="AudioButton and SoundToggle">
        <p className="text-kid-body">
          Each button always shows its words. Sounds play only when tapped. Turn sound off and the
          buttons stay usable, with the speaker crossed out.
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <SoundToggle />
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <AudioButton caption="Chime" audioKey="chime" />
          <AudioButton caption="Pop" audioKey="pop" />
          <AudioButton caption="Sparkle" audioKey="sparkle" />
          <AudioButton caption="Apple" variant="primary" />
          <AudioButton caption="A is for apple" audioKey="not-in-the-manifest" variant="positive" />
        </div>
      </Section>

      <Section title="Colour and motion direction (TKT-089)">
        <ChildPalette />
      </Section>

      <Section title="LottieAnimation (TKT-090)">
        <LottieGallery />
      </Section>

      <Section title="Scene3D (TKT-091)">
        <SceneGallery />
      </Section>

      <Section title="Delight kit (TKT-092)">
        <DelightGallery />
      </Section>

      <Section title="Mascot (Pip)">
        <div className="flex flex-wrap items-end gap-6">
          {EXPRESSIONS.map((expression) => (
            <figure key={expression} className="flex flex-col items-center gap-2">
              <Mascot expression={expression} size="md" />
              <figcaption className="text-kid-body">{expression}</figcaption>
            </figure>
          ))}
          <Mascot size="sm" />
          <Mascot size="lg" expression="cheer" label="Pip is cheering" />
        </div>
      </Section>
    </div>
  );
}
