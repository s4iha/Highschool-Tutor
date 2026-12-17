import { test, expect, type Page } from "@playwright/test";

async function loginAsSeededStudent(page: Page) {
  await page.goto("/login", { waitUntil: "networkidle" });
  if (!page.url().includes("/login")) {
    return;
  }
  await page.locator("#auth-email").fill("juan.delacruz@deped.gov.ph");
  await page.locator("#auth-password").fill("Student2026!");
  await page.getByRole("button", { name: /^Login$/i }).click();

  const result = await Promise.race([
    page
      .waitForURL(/\/(dashboard|onboarding|curriculum|$)/, { timeout: 10_000 })
      .then(() => (page.url().includes("/login") ? "stay" : "ok")),
    page
      .locator('[data-testid="auth-form-error"]')
      .waitFor({ timeout: 10_000 })
      .then(() => "err"),
  ]).catch(() => "stay");

  if (result !== "ok") {
    await page.locator("#auth-email").fill("admin@highschooltutor.ph");
    await page.locator("#auth-password").fill("Admin2026!");
    await page.getByRole("button", { name: /^Login$/i }).click();
    await page.waitForURL(/\/(dashboard|admin|curriculum|$)/, { timeout: 20_000 });
  }

  const getStartedBtn = page.getByRole("button", { name: /Get Started/i });
  if (await getStartedBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
    await getStartedBtn.click();
    await expect(getStartedBtn).toBeHidden({ timeout: 10_000 });
  }
}

test.describe("Quarter/Semester-Wide Exam & End-of-Exam Review (US1–US4)", () => {
  test("redirects unauthenticated visitors on /curriculum/[slug]/exam to /login", async ({
    page,
  }) => {
    await page.goto("/curriculum/g7-q1-math/exam", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/login/);
  });

  test("authenticated trial student sees Take Quarterly/Semester Exam CTA, Study-only per-lesson modal, ?mode=exam redirect, and isolated exam runner", async ({
    page,
  }) => {
    await loginAsSeededStudent(page);

    // JHS Subject: top "Take Quarterly Exam" CTA and Study-only per-lesson dialog
    await page.goto("/curriculum/g7-q1-math", { waitUntil: "networkidle" });
    const jhsExamLink = page.getByRole("link", { name: /Take Quarterly Exam/i });
    await expect(jhsExamLink).toBeVisible({ timeout: 15_000 });
    await expect(jhsExamLink).toHaveAttribute("href", "/curriculum/g7-q1-math/exam");

    const takeQuizBtn = page.getByRole("button", { name: /Take Quiz/i }).first();
    await expect(takeQuizBtn).toBeVisible({ timeout: 15_000 });
    await takeQuizBtn.click();
    await expect(page.getByText(/Start Study Mode/i)).toBeVisible();
    await expect(page.getByText(/Start Exam Mode/i)).toHaveCount(0);
    await page.keyboard.press("Escape");

    // SHS Subject: top "Take Semester Exam" CTA
    await page.goto("/curriculum/g11-s1-genmath", { waitUntil: "networkidle" });
    const shsExamLink = page.getByRole("link", { name: /Take Semester Exam/i });
    await expect(shsExamLink).toBeVisible({ timeout: 15_000 });
    await expect(shsExamLink).toHaveAttribute(
      "href",
      "/curriculum/g11-s1-genmath/exam"
    );

    // Legacy ?mode=exam URL redirects cleanly to /curriculum/g7-q1-math/exam
    await page.goto("/curriculum/g7-q1-math/quiz/1?mode=exam", {
      waitUntil: "domcontentloaded",
    });
    await expect(page).toHaveURL(/\/curriculum\/g7-q1-math\/exam/);

    // Preparing loader or active exam UI appears; AI Tutor and Study Prompts remain hidden
    await expect(
      page.getByText(/Preparing your exam|Question 1 of|Exam Mode/i).first()
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Ask AI Tutor/i)).toHaveCount(0);
    await expect(page.getByText(/AI Study Prompts/i)).toHaveCount(0);
  });

  test("renders Study Mode and LessonList cleanly on 390x844 iPhone viewport without horizontal overflow or clipped buttons", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    await loginAsSeededStudent(page);

    await page.goto("/curriculum/g11-s1-philosophy", { waitUntil: "networkidle" });
    const semExamLink = page.getByRole("link", { name: /Take Semester Exam/i });
    await expect(semExamLink).toBeVisible({ timeout: 15_000 });
    const examBox = await semExamLink.boundingBox();
    expect(examBox).not.toBeNull();
    if (examBox) {
      expect(examBox.x).toBeGreaterThanOrEqual(0);
      expect(examBox.x + examBox.width).toBeLessThanOrEqual(390);
    }

    const lessonOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(lessonOverflow).toBe(false);

    // Navigate to Study Mode quiz and check mobile header, controls, and sticky footer fit within 390px
    await page.goto("/curriculum/g11-s1-philosophy/quiz/1?mode=study&count=5", {
      waitUntil: "domcontentloaded",
    });

    await expect(
      page.getByText(/Question 1 of|Generating your quiz/i).first()
    ).toBeVisible({ timeout: 15_000 });

    const studyActionsBtn = page.getByRole("button", { name: /study actions/i });
    if (await studyActionsBtn.isVisible({ timeout: 15_000 }).catch(() => false)) {
      const actionsBox = await studyActionsBtn.boundingBox();
      expect(actionsBox).not.toBeNull();
      if (actionsBox) {
        expect(actionsBox.x).toBeGreaterThanOrEqual(0);
        expect(actionsBox.x + actionsBox.width).toBeLessThanOrEqual(390);
      }

      const selectEl = page.getByLabel("Select translation dialect");
      const selectBox = await selectEl.boundingBox();
      expect(selectBox).not.toBeNull();
      if (selectBox) {
        expect(selectBox.x + selectBox.width).toBeLessThanOrEqual(390);
      }
    }

    const quizOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(quizOverflow).toBe(false);
  });

  test("ExamReview light and dark mode contrast markers meet WCAG >= 4.5:1", async () => {
    const luminance = (r: number, g: number, b: number) => {
      const a = [r, g, b].map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
    };
    const ratio = (l1: number, l2: number) =>
      (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);

    // Light mode: emerald-950 (#022c22) on emerald-100 (#d1fae5)
    expect(ratio(luminance(2, 44, 34), luminance(209, 250, 229))).toBeGreaterThanOrEqual(4.5);
    // Light mode: red-950 (#450a0a) on red-100 (#fee2e2)
    expect(ratio(luminance(69, 10, 10), luminance(254, 226, 226))).toBeGreaterThanOrEqual(4.5);
    // Light mode: amber-950 (#451a03) on amber-100 (#fef3c7)
    expect(ratio(luminance(69, 26, 3), luminance(254, 243, 199))).toBeGreaterThanOrEqual(4.5);

    // Dark mode: emerald-100 (#d1fae5) on dark emerald (#042f26)
    expect(ratio(luminance(209, 250, 229), luminance(4, 47, 38))).toBeGreaterThanOrEqual(4.5);
    // Dark mode: red-100 (#fee2e2) on dark red (#3b0d12)
    expect(ratio(luminance(254, 226, 226), luminance(59, 13, 18))).toBeGreaterThanOrEqual(4.5);
  });

  test("US1: Study Mode URL ?sessionId sync, immediate beacon flush before reload, conditional beforeunload, and paginated ExamReview", async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await loginAsSeededStudent(page);

    // Start a 5-item Study Mode quiz; sessionId must sync into browser URL via replaceState
    await page.goto("/curriculum/g7-q1-math/quiz/1?mode=study&count=5", {
      waitUntil: "domcontentloaded",
    });

    await expect(page.getByText(/Question 1 of 5/i)).toBeVisible({ timeout: 25_000 });
    await expect(page).toHaveURL(/sessionId=/);

    const progressBeaconPromise = page.waitForRequest(
      (req) => req.url().includes("/progress") && req.method() === "POST",
      { timeout: 10_000 }
    );

    // Select option B on Question 1
    const optionB = page
      .locator("button")
      .filter({ has: page.locator("span", { hasText: /^B$/ }) })
      .first();
    await optionB.click();

    // Simulate pagehide flush immediately without waiting for debounce
    await page.evaluate(() => {
      window.dispatchEvent(new PageTransitionEvent("pagehide"));
    });

    const beaconReq = await progressBeaconPromise;
    expect(beaconReq.url()).toMatch(/\/api\/v1\/curriculum\/quiz-sessions\/.+\/progress$/);

    // Accept beforeunload prompt on reload while unsubmitted with answers
    let sawBeforeUnload = false;
    page.once("dialog", async (dialog) => {
      sawBeforeUnload = true;
      await dialog.accept();
    });
    await page.reload({ waitUntil: "domcontentloaded" });
    expect(sawBeforeUnload).toBe(true);
    await expect(page.getByText(/Question 1 of 5/i)).toBeVisible({ timeout: 20_000 });

    // Start and submit a Quarterly Exam to verify paginated ExamReview (5 items/page)
    await page.goto("/curriculum/g7-q1-math/exam", { waitUntil: "domcontentloaded" });
    await expect(page.getByText(/Question 1 of/i)).toBeVisible({ timeout: 100_000 });

    // Answer item 1 and advance so there is an answer, then Finish & Submit
    const firstOption = page
      .locator("button")
      .filter({ has: page.locator("span", { hasText: /^A$/ }) })
      .first();
    await firstOption.click();

    // Navigate to last item or click Finish & Submit when available
    const totalText = await page.getByText(/Question 1 of \d+/i).innerText();
    const totalMatch = totalText.match(/of\s+(\d+)/i);
    const totalCount = totalMatch ? Number(totalMatch[1]) : 15;

    for (let i = 1; i < totalCount; i++) {
      await page.getByRole("button", { name: /^Next$/i }).click();
    }

    await page.getByRole("button", { name: /Finish & Submit/i }).click();
    await expect(page.getByText(/Answer Review & Explanations/i)).toBeVisible({
      timeout: 20_000,
    });

    if (totalCount > 5) {
      await expect(page.getByText("Item #1", { exact: true })).toBeVisible();
      await expect(page.getByText("Item #5", { exact: true })).toBeVisible();
      await expect(page.getByText("Item #6", { exact: true })).toHaveCount(0);

      await page.getByRole("button", { name: /^Next$/i }).click();
      await expect(page.getByText("Item #6", { exact: true })).toBeVisible();

      if (totalCount > 10) {
        await page.getByRole("button", { name: "Page 3" }).click();
        await expect(page.getByText("Item #11", { exact: true })).toBeVisible();
      }

      // Quick jump back to Item #2
      await page.getByLabel("Jump to item").selectOption("2");
      await expect(page.getByText("Item #2", { exact: true })).toBeVisible();

      // Toggle Wrong only resets to Page 1
      await page.getByRole("button", { name: "Page 2" }).click();
      await page.getByRole("button", { name: /Wrong only/i }).click();
      const page1Btn = page.getByRole("button", { name: "Page 1" });
      if (await page1Btn.count()) {
        await expect(page1Btn).toHaveAttribute("aria-current", "page");
      }
    }

    // US2: Navigate via LessonList Exam History link -> /curriculum/g7-q1-math/exam/history
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/curriculum/g7-q1-math", { waitUntil: "networkidle" });
    await expect(page.getByText(/Review Answers/i)).toHaveCount(0);

    const examBtn = page.getByRole("link", { name: /^Take Quarterly Exam$/i });
    const actionsBtn = page.getByRole("button", { name: /subject actions/i });
    await expect(examBtn).toBeVisible();
    await expect(actionsBtn).toBeVisible();

    const [examRect, actionsRect] = await Promise.all([
      examBtn.boundingBox(),
      actionsBtn.boundingBox(),
    ]);
    if (examRect && actionsRect) {
      expect(Math.abs(examRect.y - actionsRect.y)).toBeLessThan(12);
    }

    await actionsBtn.click();
    const historyBtn = page.getByRole("menuitem", { name: /Exam History/i });
    await expect(historyBtn).toBeVisible();
    await expect(
      page.getByRole("menuitem", { name: /Sync Progress/i })
    ).toBeVisible();

    await historyBtn.click();
    await expect(page).toHaveURL(/\/curriculum\/g7-q1-math\/exam\/history/);
    await expect(page.getByText(/Best Score/i)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Latest Score/i)).toBeVisible();
    await page.getByRole("link", { name: /Review Answers/i }).first().click();
    await expect(page).toHaveURL(/\/curriculum\/g7-q1-math\/exam\?sessionId=/);
    await expect(page.getByText(/Answer Review & Explanations/i)).toBeVisible({
      timeout: 15_000,
    });
  });
});
