/**
 * How a child's progress in one lesson is worked out from their best stars at each of its
 * published activities (TKT-058). Pure: no database, no clock.
 *
 *   - `activityStars` has one entry per published activity of the lesson: the most stars the
 *     child has earned there with a finished attempt, or `undefined` if they have not finished it.
 *   - The lesson is **COMPLETED** once every published activity has a finished attempt, and stays
 *     COMPLETED (a lesson that gains an activity later does not take the child's badge away).
 *   - `bestStars` is the average of the best stars (an unfinished activity counts as 0), rounded
 *     to the nearest whole star, and **never goes down**: a replay can only improve it.
 */
export type LessonStatus = "IN_PROGRESS" | "COMPLETED";

export interface LessonProgressInput {
  activityStars: readonly (number | undefined)[];
  previous?: { status: string; bestStars: number } | null;
}

export interface LessonProgressResult {
  status: LessonStatus;
  bestStars: number;
  /** True when this call is the one that completes the lesson (it was not COMPLETED before). */
  justCompleted: boolean;
}

const clampStars = (n: number) => Math.min(3, Math.max(0, Math.round(n)));

export function aggregateLesson(input: LessonProgressInput): LessonProgressResult {
  const { activityStars, previous } = input;
  const total = activityStars.length;
  const finished = activityStars.filter((s): s is number => s !== undefined);
  const allFinished = total > 0 && finished.length === total;
  const average = total === 0 ? 0 : finished.reduce((sum, s) => sum + s, 0) / total;

  const wasCompleted = previous?.status === "COMPLETED";
  const status: LessonStatus = wasCompleted || allFinished ? "COMPLETED" : "IN_PROGRESS";
  const bestStars = Math.max(previous?.bestStars ?? 0, clampStars(average));
  return { status, bestStars: clampStars(bestStars), justCompleted: !wasCompleted && allFinished };
}
