import { test, expect } from "@playwright/test";

test.describe("Landing Metrics, MELCs Section, 5-Step Pipeline & Track Scopes (FR-005..013)", () => {
  test("displays accurate hero metrics, MELCs section, 5-step pipeline without MELCs jargon, all 9 tracks & centered arrows", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "networkidle" });

    // Verified StatsBar metrics
    await expect(page.getByText("107", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("100%", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("MELCs-Tailored", { exact: true }).first()).toBeVisible();

    // New MELCs alignment section
    await expect(
      page.getByRole("heading", { name: /DepEd MELCs/i }).first()
    ).toBeVisible();

    // Consolidated 5-step Learning Pipeline starting with Select Subject (no interactive quiz)
    await expect(page.getByText("INTERACTIVE LEARNING PIPELINE").first()).toBeVisible();
    await expect(page.getByText("Select Subject").first()).toBeVisible();
    await expect(page.getByText("Submit & Transmute Score")).toHaveCount(0);

    // All 9 tracks + Arts & Design and Sports visible in CategorySection
    const categorySection = page.locator("#categories");
    await expect(categorySection.getByText("Arts & Design").first()).toBeVisible();
    await expect(categorySection.getByText("Sports").first()).toBeVisible();

    // Hover arrow centering check inside circular badge
    const firstCard = categorySection.locator("a").first();
    const badge = firstCard.locator("div.rounded-full").last();
    const arrow = badge.locator("svg");
    await firstCard.hover();
    await page.waitForTimeout(200);
    const badgeBox = await badge.boundingBox();
    const arrowBox = await arrow.boundingBox();
    expect(badgeBox).not.toBeNull();
    expect(arrowBox).not.toBeNull();
    if (badgeBox && arrowBox) {
      const badgeCenterX = badgeBox.x + badgeBox.width / 2;
      const arrowCenterX = arrowBox.x + arrowBox.width / 2;
      expect(Math.abs(badgeCenterX - arrowCenterX)).toBeLessThanOrEqual(1.5);
    }
  });

  test("renders MELCs competencies on /subjects/g7-q1-eng and full canonical subjects on /tracks/stem-strand", async ({
    page,
  }) => {
    await page.goto("/subjects/g7-q1-eng", { waitUntil: "networkidle" });
    await expect(page.getByText(/EN7/i).first()).toBeVisible();

    await page.goto("/tracks/stem-strand", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Pre-Calculus" }).first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Basic Calculus" }).first()).toBeVisible();
  });

  test("renders landing sections cleanly at 390x844 mobile without horizontal overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/", { waitUntil: "networkidle" });

    const overflowX = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflowX).toBe(false);

    await expect(page.getByText("107", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("MELCs-Tailored", { exact: true }).first()).toBeVisible();
  });
});
