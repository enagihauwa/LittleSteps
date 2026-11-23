import { expect, test } from "../fixtures";
import { deleteEmails, firstLink, waitForEmail } from "../fixtures/mailpit";

/**
 * Smoke tests (TKT-073): the environment works end to end. A page loads from the real web app,
 * an account can be created through the real screens, and the fixtures and the Mailpit helper
 * do their jobs. The full journeys come in TKT-074 and TKT-075.
 */

test("the landing page loads with its security headers", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(/LittleSteps/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("children aged 2 to 5");
  await expect(page.getByRole("link", { name: "Create a parent account" })).toBeVisible();
  // It is a production build, so the strict policy and headers are on.
  const headers = response?.headers() ?? {};
  expect(headers["content-security-policy"]).toContain("default-src 'self'");
  expect(headers["x-frame-options"]).toBe("DENY");
});

test("a parent can register through the screens and lands in the signed-in area", async ({
  page,
  newParent,
}) => {
  await page.goto("/register");
  await page.getByLabel("Your name").fill(newParent.displayName);
  await page.getByLabel("Email address").fill(newParent.email);
  await page.getByLabel("Password", { exact: false }).first().fill(newParent.password);
  await page.getByRole("checkbox", { name: /parent or guardian/ }).check();
  await page.getByRole("button", { name: "Create account" }).click();

  // Registration signs the parent in and moves on to a page that needs a login.
  await expect(page).not.toHaveURL(/\/register/);
  await expect(page.getByRole("main")).toBeVisible();
  const me = await page.request.get("/api/v1/me");
  expect(me.status()).toBe(200);
  expect((await me.json()).email).toBe(newParent.email);
});

test("the parent and child fixtures give a signed-in browser with a child profile", async ({
  page,
  parent,
  child,
}) => {
  await page.goto("/children");
  await expect(page.getByRole("heading", { level: 1, name: "Children" })).toBeVisible();
  await expect(page.getByText(child.nickname, { exact: true }).first()).toBeVisible();
  await page.goto("/settings");
  await expect(page.getByLabel(/Your name/)).toHaveValue(parent.displayName);
});

test("the Mailpit helper finds the password reset email for one address only", async ({
  request,
  newParent,
}) => {
  // The account must exist for an email to be sent.
  const versions = await (await request.get("/api/v1/consent/current")).json();
  const created = await request.post("/api/v1/auth/register", {
    headers: { "X-LS-Client": "web" },
    data: {
      email: newParent.email,
      password: newParent.password,
      displayName: newParent.displayName,
      consent: { ...versions, parentalConsent: true },
    },
  });
  expect(created.status()).toBe(201);

  const asked = await request.post("/api/v1/auth/password-reset/request", {
    headers: { "X-LS-Client": "web" },
    data: { email: newParent.email },
  });
  expect(asked.status()).toBe(202);

  const email = await waitForEmail(newParent.email, { subject: /Reset your LittleSteps password/ });
  expect(email.to).toEqual([newParent.email]);
  expect(firstLink(email)).toContain("/reset-password#");

  // A different address has nothing, so tests cannot read each other's mail.
  await deleteEmails(newParent.email);
  await expect(waitForEmail("nobody-e2e@littlesteps.local", { timeoutMs: 1000 })).rejects.toThrow(
    /No email/,
  );
});
