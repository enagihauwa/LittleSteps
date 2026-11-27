import { createChild, expect, registerThroughApi, test, uniqueParent } from "../fixtures";

const WRITE = { "X-LS-Client": "web" };

/**
 * Child profiles (TKT-075): the limit of six, and that one family can never reach another
 * family's child by guessing an address.
 */
test("a parent can have six children and the seventh is refused, on screen and by the API", async ({
  page,
  context,
  parent,
}) => {
  void parent;
  for (let i = 1; i <= 6; i += 1) await createChild(context.request, `Kid${i}`);

  await page.goto("/children");
  await expect(page.getByText("Kid6", { exact: true }).first()).toBeVisible();
  // The screen says why there is no way to add another.
  await expect(page.getByText(/up to 6 profiles/i)).toBeVisible();
  await expect(page.getByRole("button", { name: "Add a child" })).toBeDisabled();

  const seventh = await context.request.post("/api/v1/children", {
    headers: WRITE,
    data: { nickname: "Kid7", ageGroup: "AGE_3", avatarKey: "fox" },
  });
  expect(seventh.ok()).toBe(false);
  expect(seventh.status()).toBe(409);
  expect((await seventh.json()).code).toBe("CONFLICT");
  expect((await (await context.request.get("/api/v1/children")).json()).length).toBe(6);
});

test("another family's child cannot be opened, read or changed by its address", async ({
  page,
  context,
  parent,
  browser,
}) => {
  void parent;
  const mine = await createChild(context.request, "Mine");

  // A second, separate family in a separate browser.
  const other = await browser.newContext();
  const stranger = uniqueParent();
  await registerThroughApi(other.request, stranger);
  const theirs = await createChild(other.request, "Theirs");
  const otherPage = await other.newPage();

  try {
    // On screen: their child's addresses are the same friendly "not found" as a made-up one.
    await page.goto(`/dashboard/${theirs.id}/report`);
    await expect(page.getByText("We could not find that child")).toBeVisible();
    await page.goto(`/dashboard/${theirs.id}/history`);
    await expect(page.getByText("We could not find that child")).toBeVisible();
    await page.goto(`/play/${theirs.id}`);
    await expect(page.getByRole("heading", { level: 1, name: "Oops! Nothing here" })).toBeVisible();
    await expect(page.getByText("Theirs")).toHaveCount(0);

    // In the API: the same 404 whether the child is someone else's or does not exist.
    const missing = "00000000-0000-4000-8000-000000000000";
    const answers = new Map<string, number>();
    for (const [name, id] of [
      ["theirs", theirs.id],
      ["missing", missing],
    ] as const) {
      for (const path of [
        "",
        "/progress",
        "/rewards",
        "/dashboard/summary",
        "/dashboard/history",
      ]) {
        const res = await context.request.get(`/api/v1/children/${id}${path}`);
        answers.set(`${name}${path}`, res.status());
      }
    }
    for (const [key, status] of answers) expect([key, status]).toEqual([key, 404]);
    const write = await context.request.patch(`/api/v1/children/${theirs.id}`, {
      headers: WRITE,
      data: { nickname: "Hijacked" },
    });
    expect(write.status()).toBe(404);
    const del = await context.request.delete(`/api/v1/children/${theirs.id}`, {
      headers: WRITE,
      data: { password: "whatever-password-1" },
    });
    expect(del.status()).toBe(404);

    // Their child is untouched, and mine is still mine.
    await otherPage.goto("/children");
    await expect(otherPage.getByText("Theirs", { exact: true }).first()).toBeVisible();
    await page.goto("/children");
    await expect(page.getByText(mine.nickname, { exact: true }).first()).toBeVisible();
  } finally {
    await other.request.delete("/api/v1/me", {
      headers: WRITE,
      data: { password: stranger.password },
    });
    await other.close();
  }
});
