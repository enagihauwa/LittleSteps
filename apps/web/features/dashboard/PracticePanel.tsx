"use client";

import { Card } from "@/components/ui-parent";

import { usePractice } from "./dashboardData";

const KIND_WORDS = {
  PLAY_AGAIN: "Play again",
  FINISH_LESSON: "Finish a lesson",
  TRY_CATEGORY: "Try something new",
} as const;

/**
 * "Ideas for more practice" (TKT-068): the rule-based ideas from the API, each with its plain
 * reason, and the fixed note that they are not an assessment. The whole panel stays out of the
 * way (renders nothing) while loading, on an error, and when there are no ideas: it is a bonus,
 * never a reason to block or alarm the page.
 */
export function PracticePanel({ childId }: { childId: string }) {
  const practice = usePractice(childId);
  const data = practice.data;
  if (!data || data.suggestions.length === 0) return null;
  return (
    <Card title="Ideas for more practice">
      <div className="flex flex-col gap-4">
        <ul className="flex flex-col gap-3">
          {data.suggestions.map((s) => (
            <li
              key={`${s.kind}-${s.lessonId ?? s.categorySlug}`}
              className="flex flex-col gap-1"
              data-kind={s.kind}
            >
              <span className="font-semibold">{`${KIND_WORDS[s.kind]}: ${s.lessonTitle ?? s.categoryTitle}`}</span>
              <span className="text-fg-muted">{s.reason}</span>
            </li>
          ))}
        </ul>
        <p className="text-ui-sm text-fg-muted">{data.disclaimer}</p>
      </div>
    </Card>
  );
}
