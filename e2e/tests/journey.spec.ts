import { type Page } from "@playwright/test";

import { expect, test } from "../fixtures";

/**
 * The complete journey (TKT-074), through the real screens, API and database:
 *
 *   register, log out, log in, add a child, open the parent dashboard, play the first alphabet
 *   lesson as the child (tap and drag), see the progress saved (screen and API), earn the
 *   first-lesson badge, and read it all in the parent's progress report.
 *
 * Nothing is mocked and no state is shared with another test: the parent is brand new.
 */

// The seeded first alphabet lesson, "Letters A to C": a flashcard, a picture quiz and a matching game.
const LESSON = "Letters A to C";
const PICTURE_FOR = { A: "apple", B: "ball", C: "cat" } as const;

async function registerThroughTheScreens(
  page: Page,
  parent: { displayName: string; email: string; password: string },
) {
  await page.goto("/register");
  await page.getByLabel("Your name").fill(parent.displayName);
  await page.getByLabel("Email address").fill(parent.email);
  await page.getByLabel("Password", { exact: false }).first().fill(parent.password);
  await page.getByRole("checkbox", { name: /parent or guardian/ }).check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).not.toHaveURL(/\/register/);
}

async function logOutAndLogIn(
  page: Page,
  parent: { email: string; password: string },
  isPhone: boolean,
) {
  // On a phone the account menu may sit behind the same button; it is labelled the same.
  await page.getByRole("button", { name: /^Account/ }).click();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login|\/$/);

  await page.goto("/login");
  await page.getByLabel("Email address").fill(parent.email);
  await page.getByLabel("Password", { exact: false }).first().fill(parent.password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  void isPhone;
}

async function addChild(page: Page, nickname: string) {
  await page.goto("/children");
  await page.getByRole("button", { name: "Add a child" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Add a child" });
  await dialog.getByLabel("Nickname").fill(nickname);
  await dialog.getByLabel("Age").selectOption({ label: "3 years" });
  await dialog.getByText("Fox", { exact: true }).click();
  await dialog.getByRole("button", { name: "Add child" }).click();
  await expect(page.getByText(nickname, { exact: true }).first()).toBeVisible();
}

/** The flashcard activity: look at every card, then "All done". */
async function playFlashcards(page: Page) {
  await expect(page.getByRole("heading", { name: LESSON, level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "All done" }).click();
}

/** The picture quiz: for each of the three questions tap the picture that starts with the letter. */
async function playPictureQuiz(page: Page) {
  for (const letter of ["A", "B", "C"] as const) {
    await expect(
      page.getByRole("heading", { name: `Which picture starts with ${letter}?` }),
    ).toBeVisible();
    await page
      .getByRole("group", { name: "Choose an answer" })
      .getByRole("button", { name: new RegExp(`^${PICTURE_FOR[letter]}$`, "i") })
      .click();
  }
}

/** Centre of an element, for dragging with the mouse. */
async function centre(page: Page, name: RegExp, list: string) {
  const box = await page
    .getByRole("list", { name: list })
    .getByRole("button", { name })
    .boundingBox();
  if (!box) throw new Error(`No box for ${name} in ${list}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * The matching game. On a mouse the letters are dragged onto their pictures; on a phone (touch)
 * each letter is tapped and then its picture (the same game has both ways, and the tap way is
 * what a screen reader or keyboard uses).
 */
async function playMatching(page: Page, withMouse: boolean) {
  await expect(page.getByText("Matched 0 of 3")).toBeVisible();
  if (withMouse) {
    // Dragging near the edge of the window makes the page scroll by itself. A taller window and
    // the top of the page keep every card well inside the view, so the drag is steady.
    const width = page.viewportSize()?.width ?? 1280;
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(() => window.scrollTo(0, 0));
  }
  for (const letter of ["A", "B", "C"] as const) {
    const left = new RegExp(`^${letter}$`);
    const right = new RegExp(`^${PICTURE_FOR[letter]}$`, "i");
    if (withMouse) {
      const from = await centre(page, left, "Pick these up");
      const to = await centre(page, right, "Match with these");
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(from.x + 12, from.y + 12, { steps: 4 });
      await page.mouse.move(to.x, to.y, { steps: 14 });
      // Release only once the game shows the picture as the drop target (no guessing with timers).
      await expect(
        page.getByRole("list", { name: "Match with these" }).getByRole("button", { name: right }),
      ).toHaveAttribute("data-over", "true");
      await page.mouse.up();
    } else {
      await page
        .getByRole("list", { name: "Pick these up" })
        .getByRole("button", { name: left })
        .click();
      await page
        .getByRole("list", { name: "Match with these" })
        .getByRole("button", { name: right })
        .click();
    }
    // After the last match the game ends and the lesson moves on, so only count the first two.
    const matchedSoFar = ["A", "B", "C"].indexOf(letter) + 1;
    if (matchedSoFar < 3)
      await expect(page.getByText(`Matched ${matchedSoFar} of 3`)).toBeVisible();
  }
}

test("a parent registers, adds a child, the child plays a lesson, and the parent sees it all", async ({
  page,
  newParent: parent,
  isMobile,
}) => {
  // 1. Register through the screens, then log out and log in again.
  await registerThroughTheScreens(page, parent);
  await logOutAndLogIn(page, parent, isMobile);

  // 2. Add a child, then open the parent dashboard: nothing has been played yet.
  await addChild(page, "Mia");
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  await expect(page.getByText("Mia has not played yet")).toBeVisible();
  const childId = (await (await page.request.get("/api/v1/children")).json())[0].id as string;

  // 3. The child plays the first alphabet lesson.
  await page.goto("/children");
  await page.getByRole("link", { name: "Start playing" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Hi, Mia!" })).toBeVisible();
  await page.getByRole("link", { name: /^Alphabet/ }).click();
  await page.getByRole("link", { name: new RegExp(`^${LESSON}`) }).click();

  await playFlashcards(page);
  await playPictureQuiz(page);
  await playMatching(page, !isMobile);

  // 4. The lesson is complete and the server worked out three stars (no hints, no wrong tries).
  await expect(page.getByRole("heading", { name: "Lesson complete!" })).toBeVisible();
  await expect(page.getByText("You earned 3 stars!")).toBeVisible();

  // 5. The first-lesson badge is revealed; step through every badge that was earned.
  const reveal = page.getByRole("dialog");
  await expect(reveal.getByText("You earned a badge!")).toBeVisible();
  // Step through every badge this lesson earned (the order is the server's, so do not assume it).
  const seen: string[] = [];
  for (let i = 0; i < 5 && (await reveal.isVisible()); i += 1) {
    seen.push(await reveal.innerText());
    await reveal.locator('[data-primary="true"]').click();
    await page.waitForTimeout(300);
  }
  expect(seen.join(" | ")).toContain("First lesson!");
  await expect(reveal).toBeHidden();

  // 6. The progress is recorded: checked through the API, not only the screen.
  const progress = await (await page.request.get(`/api/v1/children/${childId}/progress`)).json();
  const alphabet = progress.find((c: { slug: string }) => c.slug === "alphabet");
  expect(alphabet.completedCount).toBe(1);
  expect(alphabet.lessons[0]).toMatchObject({ title: LESSON, status: "COMPLETED", bestStars: 3 });
  const shelf = await (await page.request.get(`/api/v1/children/${childId}/rewards`)).json();
  const first = shelf.find((r: { code: string }) => r.code === "first-lesson");
  expect(first.earnedAt).not.toBeNull();

  // 7. The child's own badge shelf shows it.
  await page.goto(`/play/${childId}/rewards`);
  await expect(page.getByRole("heading", { level: 1, name: "My badges" })).toBeVisible();
  await expect(page.getByText("First lesson!").first()).toBeVisible();

  // 8. The parent sees the progress on the dashboard and in the report.
  await page.goto("/dashboard");
  await expect(page.getByText(/^1 of \d+$/).first()).toBeVisible();
  await expect(page.getByText("Mia has not played yet")).toHaveCount(0);

  await page.goto(`/dashboard/${childId}/report`);
  await expect(
    page.getByRole("heading", { level: 1, name: "Progress report for Mia" }),
  ).toBeVisible();
  const lessons = page.getByRole("table", { name: "Alphabet lessons" });
  const row = lessons.getByRole("row", { name: new RegExp(LESSON) });
  await expect(row).toContainText("Completed");
  await expect(row).toContainText("3 of 3 stars");
  const badges = page.getByRole("table", { name: "Badges earned" });
  await expect(badges.getByRole("row", { name: /First lesson!/ })).toBeVisible();
});
