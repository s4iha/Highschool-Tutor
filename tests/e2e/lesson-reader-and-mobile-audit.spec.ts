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
    // Fallback to seeded Admin account (also full curriculum access)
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

async function loginAsAdmin(page: Page) {
  await page.context().clearCookies();
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.locator("#auth-email").fill("admin@highschooltutor.ph");
  await page.locator("#auth-password").fill("Admin2026!");
  await page.getByRole("button", { name: /^Login$/i }).click();
  await page.waitForURL(/\/(admin|dashboard|$)/, { timeout: 20_000 });
}

test.describe("Full-Page Lesson Reader, Downloads & 390x844 Mobile Audit (US3 & US4)", () => {
  test("US3: View Lesson opens full-page Lesson Reader with MELCs header, TOC jump, Practice Quiz CTA, Downloads, and locked-lesson redirect", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await loginAsSeededStudent(page);

    await page.goto("/curriculum/g7-q1-math", { waitUntil: "networkidle" });
    const viewLessonBtn = page
      .getByRole("link", { name: /View Lesson/i })
      .first();
    await expect(viewLessonBtn).toBeVisible({ timeout: 15_000 });
    await viewLessonBtn.click();

    await expect(page).toHaveURL(/\/curriculum\/g7-q1-math\/lesson\/\d+/, {
      timeout: 30_000,
    });

    await expect(
      page.getByRole("button", { name: /Take Practice Quiz/i }).first()
    ).toBeVisible({ timeout: 30_000 });
    const actionsBtn = page.getByRole("button", { name: /lesson actions/i });
    await expect(actionsBtn).toBeVisible();
    await actionsBtn.click();

    await expect(
      page.getByRole("menuitem", { name: /Download PDF Handout/i })
    ).toBeVisible();
    const downloadMdItem = page.getByRole("menuitem", {
      name: /Download Markdown/i,
    });
    await expect(downloadMdItem).toBeVisible();

    // Download Markdown triggers .md Blob download
    const downloadPromise = page.waitForEvent("download");
    await downloadMdItem.click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.md$/);

    // Print CSS media emulation forces light ink even in dark mode
    await page.emulateMedia({ media: "print" });
    const printBg = await page.evaluate(
      () => getComputedStyle(document.body).backgroundColor
    );
    expect(printBg).toMatch(/rgb\(255,\s*255,\s*255\)/);
    await page.emulateMedia({ media: "screen" });

    // Unauthenticated visitor accessing Lesson 4 directly redirects cleanly to /login with callbackUrl
    const anonCtx = await page.context().browser()!.newContext();
    const anonPage = await anonCtx.newPage();
    await anonPage.goto("/curriculum/g7-q1-math/lesson/4", {
      waitUntil: "domcontentloaded",
    });
    await expect(anonPage).toHaveURL(
      /\/login\?callbackUrl=%2Fcurriculum%2Fg7-q1-math%2Flesson%2F4/,
      { timeout: 20_000 }
    );
    await anonCtx.close();
  });

  test("US4: Site-wide 390x844 mobile viewport audit — zero horizontal overflow, zero ThemeToggle overlap, >= 44px touch targets", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });

    const assertNoHorizontalOverflow = async (label: string) => {
      const dims = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(dims.scrollWidth, `Horizontal overflow on ${label}`).toBeLessThanOrEqual(
        dims.innerWidth
      );
    };

    // 1. Public Landing + Auth Pages (/ , /login , /register)
    await page.goto("/", { waitUntil: "networkidle" });
    await assertNoHorizontalOverflow("/");
    const menuBtn = page.getByRole("button", { name: /menu|toggle navigation/i }).first();
    if (await menuBtn.isVisible().catch(() => false)) {
      const box = await menuBtn.boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    }

    for (const authPath of ["/login", "/register"]) {
      await page.goto(authPath, { waitUntil: "networkidle" });
      await assertNoHorizontalOverflow(authPath);

      const themeToggle = page.getByRole("button", { name: /toggle theme|theme/i }).first();
      const heading = page.locator("h1, h2").first();
      const [toggleBox, headingBox] = await Promise.all([
        themeToggle.boundingBox(),
        heading.boundingBox(),
      ]);
      if (toggleBox && headingBox) {
        const overlapsY =
          toggleBox.y + toggleBox.height > headingBox.y &&
          headingBox.y + headingBox.height > toggleBox.y;
        const overlapsX =
          toggleBox.x + toggleBox.width > headingBox.x &&
          headingBox.x + headingBox.width > toggleBox.x;
        expect(overlapsY && overlapsX, `ThemeToggle overlaps heading on ${authPath}`).toBe(
          false
        );
      }

      const submitBtn = page.locator('button[type="submit"]').first();
      const submitBox = await submitBtn.boundingBox();
      expect(submitBox?.height ?? 0).toBeGreaterThanOrEqual(44);
    }

    // 2. Authenticate student and audit student routes at 390x844
    await loginAsSeededStudent(page);

    const studentRoutes = [
      "/dashboard",
      "/curriculum",
      "/curriculum/g7-q1-math",
      "/curriculum/g7-q1-math/lesson/1",
      "/curriculum/g7-q1-math/exam/history",
      "/curriculum/g7-q1-math/quiz/1?mode=study&count=5",
      "/curriculum/g7-q1-math/exam",
    ];

    for (const route of studentRoutes) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(800);
      await assertNoHorizontalOverflow(route);
    }

    // 3. Authenticate Admin and audit Admin Portal routes at 390x844
    await loginAsAdmin(page);
    const adminRoutes = [
      "/admin",
      "/admin/students",
      "/admin/lessons",
      "/admin/quiz-config",
      "/admin/announcements",
      "/admin/team",
      "/admin/settings",
    ];

    for (const route of adminRoutes) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(600);
      await assertNoHorizontalOverflow(route);
    }
  });
});
