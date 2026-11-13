import { Injectable } from "@nestjs/common";

/** A dependency check: resolves if healthy, rejects (or times out) if not. */
export type ReadinessCheck = () => Promise<void>;

export interface ReadinessResult {
  ok: boolean;
  checks: Record<string, "up" | "down">;
}

const CHECK_TIMEOUT_MS = 2000;

/**
 * Modules register their dependency checks here (the database check is added with Prisma,
 * TKT-010). Failure details are deliberately not exposed: only up/down per check.
 */
@Injectable()
export class ReadinessService {
  private readonly checks = new Map<string, ReadinessCheck>();

  register(name: string, check: ReadinessCheck): void {
    this.checks.set(name, check);
  }

  async run(): Promise<ReadinessResult> {
    const entries = await Promise.all(
      [...this.checks].map(async ([name, check]) => {
        try {
          await withTimeout(check(), CHECK_TIMEOUT_MS);
          return [name, "up"] as const;
        } catch {
          return [name, "down"] as const;
        }
      }),
    );
    const checks = Object.fromEntries(entries) as ReadinessResult["checks"];
    return { ok: entries.every(([, state]) => state === "up"), checks };
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
