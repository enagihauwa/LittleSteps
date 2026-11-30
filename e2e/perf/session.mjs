// A fake family for the performance measurements (TKT-079), made through the API of the e2e
// servers (`E2E_KEEP_SERVERS=1`). The child has a long play history so that the pages and queries
// that summarise it have real work to do. Never point this at anything but the throwaway e2e app.
import { randomBytes } from "node:crypto";

export const WEB_URL = `http://localhost:${process.env["E2E_WEB_PORT"] ?? 4910}`;

const PASSWORD = "purple-giraffe-eats-pancakes-42";

/** `fetch` that keeps cookies, enough to act as one signed-in browser. */
export function createClient() {
  const jar = new Map();
  async function call(path, { method = "GET", body } = {}) {
    const response = await fetch(`${WEB_URL}${path}`, {
      method,
      redirect: "manual",
      headers: {
        ...(method === "GET" ? {} : { "X-LS-Client": "web" }),
        ...(body ? { "Content-Type": "application/json" } : {}),
        Cookie: [...jar].map(([name, value]) => `${name}=${value}`).join("; "),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    for (const cookie of response.headers.getSetCookie()) {
      const [pair] = cookie.split(";");
      const at = pair.indexOf("=");
      jar.set(pair.slice(0, at), pair.slice(at + 1));
    }
    return response;
  }
  async function json(path, options) {
    const response = await call(path, options);
    if (!response.ok) throw new Error(`${options?.method ?? "GET"} ${path}: ${response.status}`);
    return response.status === 204 ? null : response.json();
  }
  return { call, json, jar };
}

/** Registers a parent and a child, and finishes `attempts` activities for the child. */
export async function createFamily(attempts = 0) {
  const client = createClient();
  const email = `perf-${randomBytes(5).toString("hex")}@littlesteps.local`;
  const versions = await client.json("/api/v1/consent/current");
  await client.json("/api/v1/auth/register", {
    method: "POST",
    body: {
      email,
      password: PASSWORD,
      displayName: "Perf Parent",
      consent: { ...versions, parentalConsent: true },
    },
  });
  const child = await client.json("/api/v1/children", {
    method: "POST",
    body: { nickname: "Perf", ageGroup: "AGE_5", avatarKey: "fox" },
  });

  const base = `/api/v1/children/${child.id}`;
  const lessons = [];
  for (const category of await client.json(`${base}/categories`)) {
    for (const summary of await client.json(`${base}/categories/${category.slug}/lessons`)) {
      lessons.push({
        ...(await client.json(`/api/v1/lessons/${summary.id}`)),
        slug: category.slug,
      });
    }
  }
  const activities = lessons.flatMap((lesson) => lesson.activities);
  for (let i = 0; i < attempts; i += 1) {
    const activityId = activities[i % activities.length].id;
    const started = await client.json(`${base}/attempts`, {
      method: "POST",
      body: { activityId },
    });
    await client.json(`${base}/attempts/${started.id}/complete`, {
      method: "POST",
      body: { hintsUsed: i % 3, retries: i % 4 },
    });
  }
  return { client, email, password: PASSWORD, childId: child.id, lessons };
}
