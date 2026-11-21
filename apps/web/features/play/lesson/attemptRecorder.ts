import { z } from "zod";

import { type Reward, rewardSchema } from "@/features/rewards/rewardsData";
import { isApiError } from "@/services/api-error";
import { apiClient } from "@/services/apiClient";

const startedSchema = z.object({ id: z.string() });
const resultSchema = z.object({
  id: z.string(),
  stars: z.number(),
  lessonProgress: z.object({
    lessonId: z.string(),
    status: z.enum(["NOT_STARTED", "IN_PROGRESS", "COMPLETED"]),
    bestStars: z.number(),
  }),
  newRewards: z.array(rewardSchema).default([]),
});

export type AttemptResult = z.infer<typeof resultSchema>;
export type LessonProgress = AttemptResult["lessonProgress"];
/** What the child did in an activity: hints shown, and wrong tries in all. */
export interface AttemptReport {
  hintsUsed: number;
  retries: number;
}

/** The two server calls, so tests can stand in for them. */
export interface AttemptApi {
  start(activityId: string): Promise<{ id: string }>;
  complete(attemptId: string, report: AttemptReport): Promise<AttemptResult>;
}

/** The real calls for one child. The stars are worked out by the server, never here. */
export function attemptApi(childId: string): AttemptApi {
  const base = `/children/${encodeURIComponent(childId)}/attempts`;
  return {
    start: (activityId) => apiClient.post(base, { activityId }, { schema: startedSchema }),
    complete: (attemptId, report) =>
      apiClient.post(`${base}/${encodeURIComponent(attemptId)}/complete`, report, {
        schema: resultSchema,
      }),
  };
}

export interface FlushResult {
  /** How many finished activities could not be saved yet. */
  failed: number;
  /** The child's progress in the lesson as the server last confirmed it. */
  progress: LessonProgress | null;
  /** Badges earned since the last time this was asked, each reported once. */
  newRewards: Reward[];
}

/**
 * Starts an attempt when an activity is shown and saves the result when the child finishes it
 * (TKT-059). It never gets in the child's way: a failed save stays in memory and is tried again
 * on request, so nothing the child did is lost. An attempt the server has expired is started
 * again and the same result is saved to the new one.
 */
export class AttemptRecorder {
  private readonly started = new Map<string, Promise<{ id: string }>>();
  private readonly pending = new Map<string, AttemptReport>();
  private readonly saving = new Map<string, Promise<void>>();
  private readonly saved: AttemptResult[] = [];
  private readonly reported = new Set<string>();

  constructor(
    private readonly api: AttemptApi,
    private readonly onSaved?: (result: AttemptResult) => void,
  ) {}

  /** Call when an activity is shown. Starting is quiet: a failure is dealt with when saving. */
  begin(activityId: string): void {
    if (this.started.has(activityId)) return;
    // Wrapped so even a call that throws at once cannot get in the child's way.
    const attempt = Promise.resolve().then(() => this.api.start(activityId));
    attempt.catch(() => this.started.delete(activityId));
    this.started.set(activityId, attempt);
  }

  /** The child finished the activity. Returns when it has been saved or has failed. */
  record(activityId: string, report: AttemptReport): Promise<void> {
    this.pending.set(activityId, report);
    return this.save(activityId);
  }

  /** Wait for everything in flight and report what is still unsaved. */
  async flush(): Promise<FlushResult> {
    await Promise.all([...this.saving.values()]);
    return this.state();
  }

  /** Try again for everything that failed. */
  async retry(): Promise<FlushResult> {
    await Promise.all([...this.pending.keys()].map((id) => this.save(id)));
    return this.state();
  }

  private state(): FlushResult {
    return {
      failed: this.pending.size,
      progress: this.bestProgress(),
      newRewards: this.takeNewRewards(),
    };
  }

  /** Rewards the server reported that have not been handed out yet (each code only once). */
  private takeNewRewards(): Reward[] {
    const fresh: Reward[] = [];
    for (const result of this.saved) {
      for (const reward of result.newRewards ?? []) {
        if (this.reported.has(reward.code)) continue;
        this.reported.add(reward.code);
        fresh.push(reward);
      }
    }
    return fresh;
  }

  /** Progress never goes down on the server, so the best one seen is the latest. */
  private bestProgress(): LessonProgress | null {
    const rank = (p: LessonProgress) => (p.status === "COMPLETED" ? 10 : 0) + p.bestStars;
    return this.saved
      .map((r) => r.lessonProgress)
      .reduce<LessonProgress | null>(
        (best, p) => (!best || rank(p) >= rank(best) ? p : best),
        null,
      );
  }

  private save(activityId: string): Promise<void> {
    const running = this.saving.get(activityId);
    if (running) return running;
    const job = this.saveNow(activityId).finally(() => this.saving.delete(activityId));
    this.saving.set(activityId, job);
    return job;
  }

  private async attemptFor(activityId: string): Promise<{ id: string }> {
    const earlier = this.started.get(activityId);
    if (earlier) {
      try {
        return await earlier;
      } catch {
        // The start did not work; start again below.
      }
    }
    this.started.delete(activityId);
    this.begin(activityId);
    return this.started.get(activityId) as Promise<{ id: string }>;
  }

  private async saveNow(activityId: string): Promise<void> {
    const report = this.pending.get(activityId);
    if (!report) return;
    try {
      let result: AttemptResult;
      try {
        result = await this.api.complete((await this.attemptFor(activityId)).id, report);
      } catch (error) {
        // The server dropped the attempt (a day has passed): start a new one with the same result.
        if (!(isApiError(error) && error.status === 409)) throw error;
        this.started.delete(activityId);
        result = await this.api.complete((await this.attemptFor(activityId)).id, report);
      }
      this.pending.delete(activityId);
      this.started.delete(activityId);
      this.saved.push(result);
      this.onSaved?.(result);
    } catch {
      // Stays in `pending`; the child is not told anything scary, and can try again.
    }
  }
}
