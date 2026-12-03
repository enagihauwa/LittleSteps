import type { Metadata } from "next";

import { Mascot } from "@/components/ui-child";
import { ButtonLink } from "@/components/ui-parent";
import { ROUTES } from "@/lib/routes";

export const metadata: Metadata = {
  title: { absolute: "LittleSteps | Play-based learning for toddlers" },
};

const LEARNING = [
  {
    icon: "🔤",
    border: "border-rainbow-coral",
    title: "Letters and numbers",
    text: "Big friendly letters and counting, one small step at a time.",
  },
  {
    icon: "🎨",
    border: "border-rainbow-orange",
    title: "Colours and shapes",
    text: "Spot, match and sort the world around them.",
  },
  {
    icon: "🐾",
    border: "border-rainbow-green",
    title: "Animals and everyday things",
    text: "Meet animals and name the things in their day.",
  },
  {
    icon: "🎲",
    border: "border-rainbow-violet",
    title: "Little games",
    text: "Matching, memory, puzzles and sorting, with a star for every try.",
  },
];

const PROMISES = [
  "A grown-up creates the account. Children never sign up.",
  "We only ask for a nickname for a child, never a full name or photo.",
  "No adverts, no tracking in the children's area, no links out to other sites.",
  "No timers, streaks or scores to lose. Every try earns encouragement.",
];

export default function HomePage() {
  return (
    <main id="main-content">
      <section className="mx-auto flex w-full max-w-5xl flex-col items-start gap-5 px-4 py-10 md:py-14">
        <div className="flex w-full flex-col items-center gap-6 rounded-xl border-4 border-rainbow-yellow bg-surface p-6 shadow-card md:flex-row md:p-10">
          <div className="flex flex-col items-start gap-5">
            <h1 className="max-w-3xl font-heading text-kid-heading font-bold">
              Gentle, play-based learning for children aged 2 to 5
            </h1>
            <p className="max-w-2xl text-ui-lg text-fg-muted">
              LittleSteps turns letters, numbers, colours and animals into short, calm games. You
              set it up and stay in charge. Your child just plays. LittleSteps is still being built,
              so some pages are not ready yet.
            </p>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href={ROUTES.register}>Create a parent account</ButtonLink>
              <ButtonLink href={ROUTES.login} variant="secondary">
                Log in
              </ButtonLink>
            </div>
          </div>
          <div aria-hidden="true" className="shrink-0">
            <Mascot expression="cheer" size="lg" />
          </div>
        </div>
      </section>

      <section aria-labelledby="learn-heading">
        <div className="mx-auto w-full max-w-5xl px-4 py-10">
          <h2 id="learn-heading" className="font-heading text-kid-title font-bold">
            What children can do
          </h2>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2">
            {LEARNING.map((item) => (
              <li
                key={item.title}
                className={`rounded-card border-4 bg-surface p-4 shadow-card ${item.border}`}
              >
                <h3 className="font-heading text-ui-xl font-bold">
                  <span aria-hidden="true" className="mr-2">
                    {item.icon}
                  </span>
                  {item.title}
                </h3>
                <p className="mt-1 text-fg-muted">{item.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="trust-heading">
        <div className="mx-auto w-full max-w-5xl px-4 py-10">
          <div className="rounded-card border-4 border-rainbow-green bg-surface p-5 shadow-card">
            <h2 id="trust-heading" className="font-heading text-kid-title font-bold">
              Made for parents to trust
            </h2>
            <ul className="mt-5 flex list-disc flex-col gap-2 pl-6 text-ui-lg">
              {PROMISES.map((promise) => (
                <li key={promise}>{promise}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </main>
  );
}
