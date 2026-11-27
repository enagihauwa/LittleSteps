import { E2E_PASSWORD, expect, registerThroughApi, test } from "../fixtures";
import { deleteEmails, firstLink, waitForEmail } from "../fixtures/mailpit";

const WRITE = { "X-LS-Client": "web" };

/**
 * Sign-in and account failure paths (TKT-075), through the real screens: a taken email, invalid
 * inputs, a wrong password, being locked out for a while, a session that expires and is renewed,
 * a session that cannot be renewed, and a password reset by email.
 */
test.describe("registering with bad details", () => {
  test("an email that already has an account is refused, without saying which", async ({
    page,
    request,
    newParent,
  }) => {
    await registerThroughApi(request, newParent); // the account already exists
    await page.goto("/register");
    await page.getByLabel("Your name").fill("Someone Else");
    await page.getByLabel("Email address").fill(newParent.email);
    await page.getByLabel("Password", { exact: false }).first().fill(E2E_PASSWORD);
    await page.getByRole("checkbox", { name: /parent or guardian/ }).check();
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.getByText("We could not create an account with those details")).toBeVisible();
    await expect(page.getByRole("alert").getByRole("link", { name: "log in" })).toBeVisible();
    await expect(page).toHaveURL(/\/register/);
  });

  test("empty and invalid inputs are explained next to the fields and nothing is sent", async ({
    page,
  }) => {
    const sent: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/auth/register")) sent.push(r.url());
    });
    await page.goto("/register");
    await page.getByRole("button", { name: "Create account" }).click();
    // Every field is marked, and the first one gets the focus.
    await expect(page.locator('[aria-invalid="true"]').first()).toBeVisible();
    expect(await page.locator('[aria-invalid="true"]').count()).toBeGreaterThanOrEqual(3);

    await page.getByLabel("Your name").fill("Ada");
    await page.getByLabel("Email address").fill("not-an-email");
    await page.getByLabel("Password", { exact: false }).first().fill("short");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText(/valid email/i)).toBeVisible();
    await expect(
      page.getByText(/at least 10 characters|too short|10 or more/i).first(),
    ).toBeVisible();
    expect(sent).toEqual([]);
  });
});

test.describe("logging in", () => {
  test("a wrong password gives one kind, generic message and never signs in", async ({
    page,
    request,
    newParent,
  }) => {
    await registerThroughApi(request, newParent);
    await page.goto("/login");
    await page.getByLabel("Email address").fill(newParent.email);
    await page.getByLabel("Password", { exact: false }).first().fill("not-the-right-password-1");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByText("Incorrect email or password")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
    expect((await page.request.get("/api/v1/me")).status()).toBe(401);
  });

  test("too many wrong tries pause the account for a while, even for the right password", async ({
    page,
    request,
    newParent,
  }) => {
    await registerThroughApi(request, newParent);
    const wrong = { email: newParent.email, password: "not-the-right-password-1" };
    const statuses: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      statuses.push(
        (await page.request.post("/api/v1/auth/login", { headers: WRITE, data: wrong })).status(),
      );
    }
    // Five wrong tries are answered as wrong; after that the account waits.
    expect(statuses.slice(0, 5).every((s) => s === 401)).toBe(true);
    expect(statuses[5]).toBe(429);

    // Even the right password is refused during the pause, and the screen says so kindly.
    await page.goto("/login");
    await page.getByLabel("Email address").fill(newParent.email);
    await page.getByLabel("Password", { exact: false }).first().fill(newParent.password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByText("Too many tries")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe("sessions", () => {
  test("an expired access token is renewed quietly and the page just works", async ({
    page,
    context,
    parent,
  }) => {
    void parent;
    const before = (await context.cookies()).find((c) => c.name === "ls_at");
    expect(before).toBeDefined();
    // Make the short-lived token invalid, as if it had run out; the long-lived one is intact.
    await context.addCookies([{ ...before!, value: "expired.or.damaged" }]);

    // The page asks, is told the token is no good, renews it quietly and asks again.
    const renewed = page.waitForResponse((r) => r.url().includes("/api/v1/auth/refresh"));
    await page.goto("/dashboard");
    expect((await renewed).status()).toBe(204);
    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
    // A fresh token was issued (the damaged one may linger under another path, but is not used).
    const tokens = (await context.cookies()).filter((c) => c.name === "ls_at");
    expect(tokens.some((c) => c.value !== "expired.or.damaged")).toBe(true);
    expect((await page.request.get("/api/v1/me")).status()).toBe(200);
  });

  test("when the session cannot be renewed the parent is sent to log in and comes back after", async ({
    page,
    context,
    parent,
  }) => {
    const cookies = await context.cookies();
    // Damage both tokens: nothing can be renewed.
    await context.addCookies(
      cookies
        .filter((c) => c.name === "ls_at" || c.name.includes("rt"))
        .map((c) => ({ ...c, value: "gone" })),
    );
    await page.goto("/settings");
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fsettings|\/login/);

    await page.getByLabel("Email address").fill(parent.email);
    await page.getByLabel("Password", { exact: false }).first().fill(parent.password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/settings/);
    await expect(page.getByLabel(/Your name/)).toHaveValue(parent.displayName);
  });
});

test.describe("password reset by email", () => {
  test("the link in the email lets the parent choose a new password, once", async ({
    page,
    request,
    newParent,
  }) => {
    await registerThroughApi(request, newParent);
    await deleteEmails(newParent.email);

    await page.goto("/forgot-password");
    await page.getByLabel("Email address").fill(newParent.email);
    await page.getByRole("button", { name: /send|reset/i }).click();
    await expect(page.getByText("Check your email")).toBeVisible();

    const email = await waitForEmail(newParent.email, {
      subject: /Reset your LittleSteps password/,
    });
    const link = firstLink(email);
    expect(link).toContain("/reset-password#");

    const newPassword = "quiet-orange-owl-sings-7";
    await page.goto(link.replace(/^https?:\/\/[^/]+/, ""));
    await page.getByRole("textbox", { name: /New password/ }).fill(newPassword);
    await page.getByRole("button", { name: /change|save|reset/i }).click();
    await expect(page.getByText("Your password has been changed")).toBeVisible();

    // The new password works, the old one does not, and the link cannot be used again.
    const old = await page.request.post("/api/v1/auth/login", {
      headers: WRITE,
      data: { email: newParent.email, password: newParent.password },
    });
    expect(old.status()).toBe(401);
    const fresh = await page.request.post("/api/v1/auth/login", {
      headers: WRITE,
      data: { email: newParent.email, password: newPassword },
    });
    expect(fresh.status()).toBe(200);

    // (Leave the page first: opening the same address again would only change the "#" part.)
    await page.goto("/login");
    await page.goto(link.replace(/^https?:\/\/[^/]+/, ""));
    await page.getByRole("textbox", { name: /New password/ }).fill("another-green-heron-flies-9");
    await page.getByRole("button", { name: /change|save|reset/i }).click();
    await expect(page.getByText("This reset link does not work")).toBeVisible();
  });
});
