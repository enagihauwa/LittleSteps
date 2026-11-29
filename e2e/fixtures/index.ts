import { randomBytes } from "node:crypto";

import { type APIRequestContext, expect, test as base } from "@playwright/test";

import { deleteEmails } from "./mailpit";

/** A password that passes the app's rules. Fake, used only against the throwaway e2e database. */
export const E2E_PASSWORD = "purple-giraffe-eats-pancakes-42";

export interface ParentAccount {
  email: string;
  password: string;
  displayName: string;
}

export interface ChildProfile {
  id: string;
  nickname: string;
}

/** Writes need this header (the API rejects them without it). */
const CLIENT_HEADER = { "X-LS-Client": "web" };

/** A new address nobody has used: tests never share accounts, so they can run in parallel. */
export function uniqueParent(): ParentAccount {
  const tag = randomBytes(5).toString("hex");
  return {
    email: `e2e-${tag}@littlesteps.local`,
    password: E2E_PASSWORD,
    displayName: `Parent ${tag}`,
  };
}

/** Registers an account through the API (fast) and leaves the request context signed in. */
export async function registerThroughApi(request: APIRequestContext, parent: ParentAccount) {
  const versions = await (await request.get("/api/v1/consent/current")).json();
  const response = await request.post("/api/v1/auth/register", {
    headers: CLIENT_HEADER,
    data: {
      email: parent.email,
      password: parent.password,
      displayName: parent.displayName,
      consent: { ...versions, parentalConsent: true },
    },
  });
  expect(response.status(), "registering the test parent").toBe(201);
}

/** Erases the account and everything in it. Used after tests so the database stays small. */
export async function deleteAccount(request: APIRequestContext, parent: ParentAccount) {
  await request.delete("/api/v1/me", {
    headers: CLIENT_HEADER,
    data: { password: parent.password },
  });
  await deleteEmails(parent.email);
}

export async function createChild(
  request: APIRequestContext,
  nickname = "Mia",
  ageGroup = "AGE_3",
): Promise<ChildProfile> {
  const response = await request.post("/api/v1/children", {
    headers: CLIENT_HEADER,
    data: { nickname, ageGroup, avatarKey: "fox" },
  });
  expect(response.status(), "creating the test child").toBe(201);
  return { id: (await response.json()).id, nickname };
}

interface Fixtures {
  /** A fresh parent account that is **not** signed in (for registration and login tests). */
  newParent: ParentAccount;
  /** A registered parent already signed in in this browser. Erased after the test. */
  parent: ParentAccount;
  /** A child profile belonging to `parent`. */
  child: ChildProfile;
}

export const test = base.extend<Fixtures>({
  // The test browsers stay quiet: the app's own "sound off" setting is switched on, so a run does
  // not talk and chime from the developer's speakers. E2E_SOUND=1 lets it be heard.
  context: async ({ context }, use) => {
    if (!process.env["E2E_SOUND"]) {
      await context.addInitScript(() => {
        try {
          window.localStorage.setItem("ls.soundMuted", "true");
        } catch {
          // A blank page has no storage; there is nothing to play there either.
        }
      });
    }
    await use(context);
  },

  newParent: async ({ request }, use) => {
    const parent = uniqueParent();
    await use(parent);
    // The test may or may not have created it; ignore a failed delete.
    await request
      .post("/api/v1/auth/login", {
        headers: CLIENT_HEADER,
        data: { email: parent.email, password: parent.password },
      })
      .then(() => deleteAccount(request, parent))
      .catch(() => undefined);
    await deleteEmails(parent.email);
  },

  parent: async ({ context }, use) => {
    const parent = uniqueParent();
    // `context.request` shares its cookies with the browser, so the page is signed in too.
    await registerThroughApi(context.request, parent);
    await use(parent);
    await deleteAccount(context.request, parent);
  },

  child: async ({ context, parent }, use) => {
    void parent; // the child belongs to the signed-in parent
    await use(await createChild(context.request));
  },
});

export { expect };
