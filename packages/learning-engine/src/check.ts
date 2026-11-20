import type { Catalogue, SessionPlan } from "@littlesteps/shared";

import { ENGINE_RULES, type EngineRules } from "./rules";

/**
 * Checks a plan against the rules and returns every problem found (an empty list means it is
 * good). The tests use it on thousands of plans, and prove it works by feeding it plans that
 * are deliberately broken.
 */
export function checkPlan(
  plan: SessionPlan,
  catalogue: Catalogue,
  rules: Partial<EngineRules> = {},
): string[] {
  const r: EngineRules = { ...ENGINE_RULES, ...rules };
  const problems: string[] = [];
  const q = plan.questions;
  const known = new Map(catalogue.map((i) => [i.skillKey, i]));

  if (q.length > r.maxLength)
    problems.push(`session has ${q.length} questions, more than ${r.maxLength}`);
  if (q.length === 0) return problems;

  const keys = new Set<string>();
  q.forEach((question, i) => {
    const item = known.get(question.skillKey);
    if (!item) problems.push(`question ${i + 1}: unknown skill ${question.skillKey}`);
    else if (!item.activityTypes.includes(question.activityType)) {
      problems.push(
        `question ${i + 1}: ${question.activityType} cannot practise ${question.skillKey}`,
      );
    }
    if (keys.has(question.skillKey))
      problems.push(`question ${i + 1}: ${question.skillKey} appears twice`);
    keys.add(question.skillKey);
    if (r.avoidImmediateRepeat && i > 0 && q[i - 1]?.skillKey === question.skillKey) {
      problems.push(`question ${i + 1}: same item twice in a row (${question.skillKey})`);
    }
    if (question.optionCount !== question.distractors.length + 1) {
      problems.push(
        `question ${i + 1}: ${question.optionCount} options but ${question.distractors.length} wrong answers`,
      );
    }
    if (question.distractors.includes(question.skillKey)) {
      problems.push(`question ${i + 1}: the answer is also one of the wrong answers`);
    }
    if (new Set(question.distractors).size !== question.distractors.length) {
      problems.push(`question ${i + 1}: a wrong answer is repeated`);
    }
    for (const d of question.distractors) {
      if (!known.has(d)) problems.push(`question ${i + 1}: unknown wrong answer ${d}`);
    }
  });

  let run = 1;
  for (let i = 1; i < q.length; i++) {
    run = q[i]?.activityType === q[i - 1]?.activityType ? run + 1 : 1;
    if (run > r.maxSameTypeRun) {
      problems.push(
        `question ${i + 1}: more than ${r.maxSameTypeRun} ${q[i]?.activityType} in a row`,
      );
    }
  }

  const last = q[q.length - 1];
  if (last?.role !== "easy-finish") problems.push("the session does not end on an easy question");
  else if (last.optionCount > 2)
    problems.push("the closing question is not easy (more than 2 answers)");
  return problems;
}
