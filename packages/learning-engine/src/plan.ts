import {
  type ActivityType,
  type AgeGroup,
  type Catalogue,
  type CatalogueItem,
  isAgeAppropriate,
  type LearnerState,
  type PlannedQuestion,
  type QuestionRole,
  type SessionPlan,
  type SkillState,
} from "@littlesteps/shared";

import { recentSuccess, skillOf } from "./mastery";
import { randomInt, type Rng, shuffle } from "./rng";
import { ENGINE_RULES, type EngineRules } from "./rules";

export interface PlanOptions {
  /** The time now, in milliseconds. The engine never reads a clock. */
  now: number;
  /** The child's age group: only suitable items are used. */
  age: AgeGroup;
  /** Questions wanted (default and limit come from the rules). */
  length?: number;
  /** Replaces some rules (tests use this to prove each rule matters). */
  rules?: Partial<EngineRules>;
}

/** What happened to one planned question, as far as the planner needs to know. */
export interface SessionResult {
  skillKey: string;
  /** True when the child had a wrong try, needed a hint, or stopped. */
  struggled: boolean;
}

type Options2 = 1 | 2 | 3 | 4;

/** Items that can be used: valid, suitable for the age, one per skill key. */
export function eligibleItems(
  catalogue: Catalogue | undefined | null,
  age: AgeGroup,
): CatalogueItem[] {
  const seen = new Set<string>();
  const out: CatalogueItem[] = [];
  for (const item of catalogue ?? []) {
    if (!item || typeof item.skillKey !== "string" || item.skillKey === "") continue;
    if (!Array.isArray(item.activityTypes) || item.activityTypes.length === 0) continue;
    if (!isAgeAppropriate(item.minAgeGroup, age) || seen.has(item.skillKey)) continue;
    seen.add(item.skillKey);
    out.push(item);
  }
  return out;
}

const byDifficulty = (a: CatalogueItem, b: CatalogueItem) => a.difficulty - b.difficulty;

/** How many answers to offer: gentle at first, more as confidence grows, fewer after struggles. */
function optionCountFor(skill: SkillState, role: QuestionRole): Options2 {
  if (role === "new" || role === "easy-start" || role === "easy-finish") return 2;
  if (skill.consecutiveMisses >= 2) return 2;
  if (skill.confidence <= 1) return 2;
  return skill.confidence === 2 ? 3 : 4;
}

/**
 * Wrong answers for one question: from the same category first, then the closest in difficulty,
 * shuffled, and a set that was not asked recently where possible.
 */
function chooseDistractors(
  item: CatalogueItem,
  eligible: CatalogueItem[],
  wanted: number,
  type: ActivityType,
  recent: readonly string[],
  rng: Rng,
): { distractors: string[]; variant: string } {
  const others = shuffle(
    eligible.filter((o) => o.skillKey !== item.skillKey),
    rng,
  ).sort((a, b) => {
    const category = Number(a.category !== item.category) - Number(b.category !== item.category);
    return (
      category ||
      Math.abs(a.difficulty - item.difficulty) - Math.abs(b.difficulty - item.difficulty)
    );
  });
  const count = Math.min(wanted, others.length);
  const pool = others.slice(0, count + 3);
  let chosen: string[] = [];
  let variant = "";
  for (let attempt = 0; attempt < 6; attempt++) {
    chosen = shuffle(pool, rng)
      .slice(0, count)
      .map((o) => o.skillKey);
    variant = `${type}|${[...chosen].sort().join(",")}`;
    if (!recent.includes(variant)) break;
  }
  return { distractors: chosen, variant };
}

function buildQuestion(
  item: CatalogueItem,
  skill: SkillState,
  role: QuestionRole,
  type: ActivityType,
  eligible: CatalogueItem[],
  rng: Rng,
  forceTwo = false,
): PlannedQuestion {
  const wanted = (forceTwo ? 2 : optionCountFor(skill, role)) - 1;
  const { distractors, variant } = chooseDistractors(
    item,
    eligible,
    wanted,
    type,
    skill.recentVariants,
    rng,
  );
  return {
    skillKey: item.skillKey,
    activityType: type,
    optionCount: (distractors.length + 1) as Options2,
    distractors,
    hints: skill.consecutiveMisses >= 1 ? "extra" : "normal",
    variant,
    role,
  };
}

/**
 * The easiest sensible item to give the child a success: a secure one (rotating through them,
 * the one practised longest ago first, so the same few are not used every time), else a fairly
 * known one, else - only when the pace allows new items - a gentle new one, else the best known
 * one there is. A new item is never the "easy win" for a child who is finding things hard.
 */
function pickEasy(
  eligible: CatalogueItem[],
  skills: Map<string, SkillState>,
  exclude: Set<string>,
  rules: EngineRules,
  rng: Rng,
  allowNew: boolean,
): CatalogueItem | undefined {
  const free = eligible.filter((i) => !exclude.has(i.skillKey));
  const state = (i: CatalogueItem) => skills.get(i.skillKey) ?? skillOf(null, i.skillKey);
  const practised = free.filter((i) => state(i).exposures > 0 && state(i).consecutiveMisses === 0);
  const longestAgo = (a: CatalogueItem, b: CatalogueItem) =>
    (state(a).lastPracticedAt ?? 0) - (state(b).lastPracticedAt ?? 0) || byDifficulty(a, b);
  const secure = practised
    .filter((i) => state(i).confidence >= rules.confidentLevel)
    .sort(longestAgo);
  if (secure.length > 0) return secure[randomInt(Math.min(3, secure.length), rng)];
  const fairlyKnown = practised.filter((i) => state(i).confidence >= 2).sort(longestAgo);
  if (fairlyKnown.length > 0) return fairlyKnown[randomInt(Math.min(3, fairlyKnown.length), rng)];
  const gentleNew = free.filter((i) => state(i).exposures === 0).sort(byDifficulty);
  if (allowNew && gentleNew[0]) return gentleNew[0];
  const best = [...practised].sort(
    (a, b) => state(b).confidence - state(a).confidence || byDifficulty(a, b),
  )[0];
  return best ?? gentleNew[0] ?? [...free].sort(byDifficulty)[0];
}

/** Picks a type for each position, never running one type past the limit if it can be helped. */
function assignTypes(
  order: { item: CatalogueItem; role: QuestionRole }[],
  maxRun: number,
  rng: Rng,
  before: readonly ActivityType[] = [],
): ActivityType[] {
  const types: ActivityType[] = [...before];
  const offset = before.length;
  const blocked = (t: ActivityType) => {
    const tail = types.slice(-maxRun);
    return tail.length >= maxRun && tail.every((x) => x === t);
  };
  for (let i = 0; i < order.length; i++) {
    const options = (position: number) =>
      (order[position]?.item.activityTypes ?? []).filter((t) => !blocked(t));
    let allowed = options(i);
    if (allowed.length === 0) {
      // Swap in a later item that can follow the run (but never move the final easy question).
      for (let j = i + 1; j < order.length - 1 && allowed.length === 0; j++) {
        const candidate = order[j];
        if (candidate && candidate.item.activityTypes.some((t) => !blocked(t))) {
          [order[i], order[j]] = [
            order[j] as (typeof order)[number],
            order[i] as (typeof order)[number],
          ];
          allowed = options(i);
        }
      }
    }
    const pool = allowed.length > 0 ? allowed : (order[i]?.item.activityTypes ?? []);
    types.push(pool[randomInt(pool.length, rng)] as ActivityType);
  }
  return types.slice(offset);
}

/**
 * Chooses the next session. The same state, catalogue, options and seeded `rng` always give the
 * same plan. It never throws: empty or partial data gives a shorter plan, or none.
 *
 * The rules (all numbers are in ENGINE_RULES):
 *  1. Only items suitable for the age. Each item at most once per session.
 *  2. Items that are due come first, the least confident and most overdue first.
 *  3. New items join at a pace that follows recent first-try success: 2 when it is high, 1 when
 *     middling, 0 when low (but one is added when nothing else is due, so a child is never stuck).
 *  4. An easy win opens the session and another closes it, so it always ends on a success.
 *  5. The same item is never in two questions in a row; no more than 2 of one activity type in a row.
 *  6. Wrong answers come from the same category at a similar difficulty; the same exact
 *     question is not repeated if another can be made.
 *  7. 2 answers for new and shaky items, 3 for middling, 4 for secure; more hints after a struggle.
 */
export function planSession(
  state: LearnerState | undefined | null,
  catalogue: Catalogue | undefined | null,
  options: PlanOptions,
  rng: Rng,
): SessionPlan {
  const rules: EngineRules = { ...ENGINE_RULES, ...options.rules };
  const eligible = eligibleItems(catalogue, options.age);
  if (eligible.length === 0) return { questions: [], newCount: 0, dueCount: 0 };

  const wanted = Number.isFinite(options.length)
    ? Math.floor(options.length as number)
    : rules.sessionLength;
  const length = Math.max(
    1,
    Math.min(wanted < 1 ? rules.sessionLength : wanted, rules.maxLength, eligible.length),
  );

  const skills = new Map(eligible.map((i) => [i.skillKey, skillOf(state, i.skillKey)]));
  const get = (i: CatalogueItem) => skills.get(i.skillKey) as SkillState;
  const seen = eligible.filter((i) => get(i).exposures > 0);
  const unseen = eligible.filter((i) => get(i).exposures === 0).sort(byDifficulty);
  const due = seen
    .filter((i) => (get(i).nextDueAt ?? Infinity) <= options.now)
    .sort(
      (a, b) =>
        Number(get(b).consecutiveMisses > 0) - Number(get(a).consecutiveMisses > 0) ||
        get(a).confidence - get(b).confidence ||
        (get(a).nextDueAt ?? 0) - (get(b).nextDueAt ?? 0),
    );

  const rate = recentSuccess(state, rules);
  const desiredNew =
    rate === null || rate >= rules.highSuccess
      ? rules.newWhenHigh
      : rate >= rules.middlingSuccess
        ? rules.newWhenMiddling
        : rules.newWhenLow;

  // Easy wins use the same budget of new items: a gentle new item only if the pace allows one.
  const picked = new Set<string>();
  const easyStart =
    length >= 3 ? pickEasy(eligible, skills, picked, rules, rng, desiredNew > 0) : undefined;
  if (easyStart) picked.add(easyStart.skillKey);
  const easyStartNew = easyStart && get(easyStart).exposures === 0 ? 1 : 0;
  const easyFinish = pickEasy(eligible, skills, picked, rules, rng, desiredNew - easyStartNew > 0);
  if (easyFinish) picked.add(easyFinish.skillKey);

  const easyNew = [easyStart, easyFinish].filter((i) => i && get(i).exposures === 0).length;
  const middle = length - (easyStart ? 1 : 0) - (easyFinish ? 1 : 0);

  const newCandidates = unseen.filter((i) => !picked.has(i.skillKey));
  const dueCandidates = due.filter((i) => !picked.has(i.skillKey));
  let newTake = Math.min(Math.max(0, desiredNew - easyNew), newCandidates.length, middle);
  if (newTake === 0 && dueCandidates.length === 0 && newCandidates.length > 0 && middle > 0)
    newTake = 1;
  const reviewTake = Math.min(middle - newTake, dueCandidates.length);

  const chosen: { item: CatalogueItem; role: QuestionRole }[] = [
    ...newCandidates.slice(0, newTake).map((item) => ({ item, role: "new" as const })),
    ...dueCandidates.slice(0, reviewTake).map((item) => ({ item, role: "review" as const })),
  ];
  const taken = new Set([...picked, ...chosen.map((c) => c.item.skillKey)]);
  const fillers = seen
    .filter((i) => !taken.has(i.skillKey))
    .sort((a, b) => (get(a).nextDueAt ?? 0) - (get(b).nextDueAt ?? 0));
  // Top up with the items nearest to being due, but only to the minimum length.
  const have = chosen.length + (easyStart ? 1 : 0) + (easyFinish ? 1 : 0);
  const topUp = Math.max(0, Math.min(rules.minLength, length) - have);
  for (const item of fillers.slice(0, Math.min(topUp, Math.max(0, middle - chosen.length)))) {
    chosen.push({ item, role: "review" });
  }

  const order: { item: CatalogueItem; role: QuestionRole }[] = [
    ...(easyStart ? [{ item: easyStart, role: "easy-start" as const }] : []),
    ...shuffle(chosen, rng),
    ...(easyFinish ? [{ item: easyFinish, role: "easy-finish" as const }] : []),
  ];
  const types = assignTypes(order, rules.maxSameTypeRun, rng);
  const questions = order.map(({ item, role }, i) =>
    buildQuestion(item, get(item), role, types[i] as ActivityType, eligible, rng),
  );

  return {
    questions,
    newCount: questions.filter(
      (q) => get({ skillKey: q.skillKey } as CatalogueItem).exposures === 0,
    ).length,
    dueCount: due.length,
  };
}

/**
 * Adapts a session that is under way, after some questions have been played:
 *  - two struggles in a row bring an easy question next;
 *  - three struggles in all end the session early, with one easy question, rather than pushing on.
 * Returns the questions still to play (after the ones already played). Pure, like planSession.
 */
export function adaptSession(input: {
  plan: SessionPlan;
  played: readonly SessionResult[];
  state: LearnerState | undefined | null;
  catalogue: Catalogue | undefined | null;
  options: PlanOptions;
  rng: Rng;
}): PlannedQuestion[] {
  const { plan, played, state, options, rng } = input;
  const rules: EngineRules = { ...ENGINE_RULES, ...options.rules };
  const remaining = plan.questions.slice(played.length);
  if (remaining.length === 0) return [];

  const struggles = played.filter((r) => r.struggled).length;
  let trailing = 0;
  for (let i = played.length - 1; i >= 0 && played[i]?.struggled; i--) trailing++;
  if (struggles < rules.finishEarlyAfterMisses && trailing < rules.easyAfterMisses)
    return remaining;

  const eligible = eligibleItems(input.catalogue, options.age);
  const skills = new Map(eligible.map((i) => [i.skillKey, skillOf(state, i.skillKey)]));
  const playedKeys = new Set(played.map((r) => r.skillKey));
  // After struggles an easy question is a known item, never a new one.
  const easy = pickEasy(eligible, skills, playedKeys, rules, rng, false);
  if (!easy)
    return remaining.length > 0 && struggles >= rules.finishEarlyAfterMisses ? [] : remaining;

  const before = plan.questions.slice(0, played.length).map((q) => q.activityType);
  const [type] = assignTypes(
    [{ item: easy, role: "easy-finish" }],
    rules.maxSameTypeRun,
    rng,
    before,
  );
  const role: QuestionRole =
    struggles >= rules.finishEarlyAfterMisses ? "easy-finish" : "easy-start";
  const question = buildQuestion(
    easy,
    skills.get(easy.skillKey) as SkillState,
    role,
    type as ActivityType,
    eligible,
    rng,
    true,
  );
  const hinted: PlannedQuestion = { ...question, hints: "extra" };

  if (struggles >= rules.finishEarlyAfterMisses) return [{ ...hinted, role: "easy-finish" }];
  // Two in a row: an easy question next, then carry on without the item used.
  return [hinted, ...remaining.filter((q) => q.skillKey !== easy.skillKey)].slice(
    0,
    Math.max(1, remaining.length),
  );
}
