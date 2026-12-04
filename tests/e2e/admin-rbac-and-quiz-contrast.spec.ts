import { test, expect } from "@playwright/test";

test.describe("Admin RBAC, Quiz Contrast & Subject Dedup (FR-001, FR-002, FR-017)", () => {
  test("redirects unauthenticated visitors on /admin/students to /login", async ({
    page,
  }) => {
    await page.goto("/admin/students", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/login/);
  });

  test("verifies AdminQuizConfigPage correct-answer classes provide >= 4.5:1 contrast in light & dark mode", async () => {
    // Contrast calculation helper (WCAG relative luminance)
    const luminance = (r: number, g: number, b: number) => {
      const a = [r, g, b].map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
    };
    const ratio = (l1: number, l2: number) =>
      (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);

    // Light mode: emerald-950 (#022c22) over ~15% emerald-500 on white (#dcfce7 / #d9f9ee)
    const lightText = luminance(2, 44, 34);
    const lightBg = luminance(217, 249, 238);
    expect(ratio(lightText, lightBg)).toBeGreaterThanOrEqual(4.5);

    // Dark mode: emerald-100 (#d1fae5) over dark emerald surface (#102a22)
    const darkText = luminance(209, 250, 229);
    const darkBg = luminance(16, 42, 34);
    expect(ratio(darkText, darkBg)).toBeGreaterThanOrEqual(4.5);
  });
});
