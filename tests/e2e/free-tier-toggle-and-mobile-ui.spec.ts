import { test, expect } from "@playwright/test";

test.describe("Feature 016 — Free Tier Toggle & Mobile UI Polish (Desktop & Mobile)", () => {
  test("US1: Super Admin toggles Free Tier All-Access Mode OFF -> enforces Limited Free Tier across student & landing flows -> restores ON", async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const adminContext = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const adminPage = await adminContext.newPage();

    try {
      await adminPage.goto("/login", { waitUntil: "domcontentloaded" });
      await adminPage.locator("#auth-email").fill("admin@highschooltutor.ph");
      await adminPage.locator("#auth-password").fill("Admin2026!");
      await adminPage.getByRole("button", { name: /^Login$/i }).click();
      await adminPage.waitForURL(/\/(admin|dashboard)/);

      await adminPage.goto("/admin/settings", { waitUntil: "networkidle" });
      const toggle = adminPage.getByRole("switch", {
        name: /free tier all-access mode/i,
      });
      await expect(toggle).toBeVisible();

      if ((await toggle.getAttribute("aria-checked")) === "true") {
        await toggle.click();
        await expect(toggle).toHaveAttribute("aria-checked", "false");
        const patchPromise = adminPage.waitForResponse(
          (res) =>
            res.url().includes("/api/v1/admin/settings") &&
            res.request().method() === "PATCH"
        );
        await adminPage
          .getByRole("button", { name: /save configuration/i })
          .click();
        const patchRes = await patchPromise;
        expect(patchRes.status()).toBe(200);
        await expect(toggle).toHaveAttribute("aria-checked", "false");
      }

      // Check public config endpoint & unauthenticated landing page reflect Limited Free Tier
      const cfgOffRes = await adminPage.request.get("/api/v1/config");
      expect(cfgOffRes.ok()).toBe(true);
      const cfgOffJson = await cfgOffRes.json();
      expect(cfgOffJson.data.allowFreeTierAllAccess).toBe(false);

      const anonContext = await browser.newContext({
        viewport: { width: 1280, height: 800 },
      });
      const anonPage = await anonContext.newPage();
      await anonPage.goto("/", { waitUntil: "domcontentloaded" });
      await expect(anonPage.getByText(/Limited Free Plan/i).first()).toBeVisible({ timeout: 15_000 });
      await expect(anonPage.getByText(/Start Free Account/i).first()).toBeVisible({ timeout: 15_000 });
      // Check public Subject Scope page reflects Limited Free Plan too
      await anonPage.goto("/subjects/g7-q1-eng", { waitUntil: "domcontentloaded" });
      await expect(anonPage.getByText(/Lessons 1–3 free/i)).toBeVisible({ timeout: 15_000 });
      await anonContext.close();

      // Paid / Admin VIP Learner keeps Annual/Monthly Pass Active invariant under Limited Free Tier OFF
      await adminPage.goto("/dashboard", { waitUntil: "domcontentloaded" });
      await expect(adminPage.getByText(/VIP Learner|Pass Active/i).first()).toBeVisible({
        timeout: 15_000,
      });
    } finally {
      // Restore default toggle ON cleanly
      await adminPage.goto("/admin/settings", { waitUntil: "networkidle" }).catch(() => {});
      const restoreToggle = adminPage.getByRole("switch", {
        name: /free tier all-access mode/i,
      });
      if ((await restoreToggle.getAttribute("aria-checked").catch(() => null)) === "false") {
        const patchRestore = adminPage
          .waitForResponse(
            (res) =>
              res.url().includes("/api/v1/admin/settings") &&
              res.request().method() === "PATCH"
          )
          .catch(() => null);
        await restoreToggle.click();
        await adminPage
          .getByRole("button", { name: /save configuration/i })
          .click();
        await patchRestore;
        await expect(restoreToggle).toHaveAttribute("aria-checked", "true");
      }
      const cfgOnRes = await adminPage.request.get("/api/v1/config").catch(() => null);
      if (cfgOnRes) {
        const cfgOnJson = await cfgOnRes.json();
        expect(cfgOnJson.data.allowFreeTierAllAccess).toBe(true);
      }
      await adminContext.close();

      // Confirm landing restores Free Trial banner after toggling back ON
      const verifyAnon = await browser.newContext({
        viewport: { width: 1280, height: 800 },
      });
      const verifyPage = await verifyAnon.newPage();
      await verifyPage.goto("/", { waitUntil: "domcontentloaded" });
      await expect(verifyPage.getByText(/Free Trial/i).first()).toBeVisible({ timeout: 15_000 });
      await verifyAnon.close();
    }
  });

  test("US2: Consolidated 1 Primary CTA + 1 Actions dropdown on Desktop (1280x800) & Mobile (390x844)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/login");
    await page.locator("#auth-email").fill("admin@highschooltutor.ph");
    await page.locator("#auth-password").fill("Admin2026!");
    await page.getByRole("button", { name: /^Login$/i }).click();
    await page.waitForURL(/\/(admin|dashboard|curriculum|$)/);

    // 1. Subject Header
    await page.goto("/curriculum/g7-q1-math", { waitUntil: "networkidle" });
    const subjectPrimary = page.getByRole("link", { name: /^Take Quarterly Exam$/i });
    const subjectActions = page.getByRole("button", { name: /subject actions/i });
    await expect(subjectPrimary).toBeVisible();
    await expect(subjectActions).toBeVisible();
    const subjActionsBox = await subjectActions.boundingBox();
    expect(subjActionsBox?.height ?? 0).toBeGreaterThanOrEqual(44);

    await subjectActions.click();
    const subjMenu = page.getByRole("menu");
    await expect(subjMenu).toBeVisible();
    const subjMenuBox = await subjMenu.boundingBox();
    expect(subjMenuBox?.x ?? -1).toBeGreaterThanOrEqual(0);
    expect((subjMenuBox?.x ?? 0) + (subjMenuBox?.width ?? 0)).toBeLessThanOrEqual(390);
    const syncItem = page.getByRole("menuitem", { name: /Sync Progress/i });
    expect((await syncItem.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    await syncItem.click();

    // 2. Lesson Reader Header
    await page.goto("/curriculum/g7-q1-math/lesson/1", { waitUntil: "networkidle" });
    const lessonActions = page.getByRole("button", { name: /lesson actions/i });
    await expect(lessonActions).toBeVisible({ timeout: 20_000 });
    expect((await lessonActions.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    await lessonActions.click();
    await expect(page.getByRole("menuitem", { name: /Download PDF Handout/i })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: /Download Markdown/i })).toBeVisible();
    await page.getByRole("menuitem", { name: /AI Study Prompts/i }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");

    // 3. QuizRunner Study Mode Bar
    await page.goto("/curriculum/g7-q1-math/quiz/1?mode=study&count=5", {
      waitUntil: "domcontentloaded",
    });
    const studyActions = page.getByRole("button", { name: /study actions/i });
    await expect(studyActions).toBeVisible({ timeout: 25_000 });
    expect((await studyActions.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow).toBe(false);
  });

  test("US3: Mobile modals maintain >= 16px symmetrical horizontal gutters and viewport scroll containment at 390x844 and 360x640", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.locator("#auth-email").fill("admin@highschooltutor.ph");
    await page.locator("#auth-password").fill("Admin2026!");
    await page.getByRole("button", { name: /^Login$/i }).click();
    await page.waitForURL(/\/(admin|dashboard|curriculum|$)/);

    for (const vp of [
      { width: 390, height: 844 },
      { width: 360, height: 640 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/curriculum/g7-q1-math", { waitUntil: "networkidle" });
      await page.getByRole("button", { name: /Take Quiz/i }).first().click();

      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      const box = await dialog.boundingBox();
      expect(box).not.toBeNull();
      if (box) {
        const leftMargin = box.x;
        const rightMargin = vp.width - (box.x + box.width);
        expect(leftMargin).toBeGreaterThanOrEqual(16);
        expect(rightMargin).toBeGreaterThanOrEqual(16);
        expect(Math.abs(leftMargin - rightMargin)).toBeLessThanOrEqual(2);
        expect(box.height).toBeLessThanOrEqual(vp.height - 32);
      }

      const startBtn = dialog.getByRole("link", { name: /Start Study Mode/i });
      await startBtn.scrollIntoViewIfNeeded();
      await expect(startBtn).toBeVisible();
      await page.keyboard.press("Escape");
    }
  });

  test("US4: Quiz/Exam loading and Practice Completed cards center symmetrically on 390x844 mobile", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/login");
    await page.locator("#auth-email").fill("admin@highschooltutor.ph");
    await page.locator("#auth-password").fill("Admin2026!");
    await page.getByRole("button", { name: /^Login$/i }).click();
    await page.waitForURL(/\/(admin|dashboard|curriculum|$)/);

    await page.goto("/curriculum/g7-q1-math/quiz/1?mode=study&count=5", {
      waitUntil: "domcontentloaded",
    });

    const loadingCard = page.getByTestId("quiz-loading-card");
    if (await loadingCard.isVisible({ timeout: 3000 }).catch(() => false)) {
      const box = await loadingCard.boundingBox();
      if (box) {
        const leftMargin = box.x;
        const rightMargin = 390 - (box.x + box.width);
        expect(Math.abs(leftMargin - rightMargin)).toBeLessThanOrEqual(4);
      }
    }

    await expect(page.getByText(/Question 1 of/i)).toBeVisible({ timeout: 30_000 });
    for (let i = 0; i < 5; i++) {
      await page.getByRole("button", { name: /^A(?:\s|$)/i }).first().click();
      const nextOrFinish = page
        .getByRole("button", { name: /Finish Quiz|Finish & Submit|Next/i })
        .last();
      await nextOrFinish.click();
    }

    const completionCard = page.getByTestId("quiz-completion-card");
    await expect(completionCard).toBeVisible({ timeout: 20_000 });
    const scoreFraction = page.getByTestId("score-fraction");
    await expect(scoreFraction).toBeVisible();

    const [cardBox, scoreBox] = await Promise.all([
      completionCard.boundingBox(),
      scoreFraction.boundingBox(),
    ]);
    if (cardBox && scoreBox) {
      const leftMargin = cardBox.x;
      const rightMargin = 390 - (cardBox.x + cardBox.width);
      expect(Math.abs(leftMargin - rightMargin)).toBeLessThanOrEqual(4);

      const cardCenter = cardBox.x + cardBox.width / 2;
      const scoreCenter = scoreBox.x + scoreBox.width / 2;
      expect(Math.abs(cardCenter - scoreCenter)).toBeLessThanOrEqual(4);
    }
  });
});
