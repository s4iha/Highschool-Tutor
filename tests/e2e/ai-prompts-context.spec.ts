import { test, expect } from "@playwright/test";

test.describe("Adaptive AI Study Prompts & Context Contract (US4)", () => {
  test("Subject Scope & Curriculum pages render MELCs context without generic formula leakage in English", async ({
    page,
  }) => {
    await page.goto("/subjects/g7-q1-eng");
    await expect(page.getByRole("heading", { name: /English/i }).first()).toBeVisible();
    await expect(
      page.getByText(/Most Essential Learning Competencies/i).first()
    ).toBeVisible();

    const bodyText = await page.locator("body").innerText();
    expect(bodyText).not.toMatch(/Show me how to use the formula/i);
  });

  test("Student curriculum or auth redirect handles protected AI prompt views gracefully", async ({
    page,
  }) => {
    await page.goto("/curriculum/g7-q1-eng");
    // Unauthenticated users are redirected cleanly to login; authenticated users see English lesson modules
    await expect(page).toHaveURL(/\/(login|curriculum\/g7-q1-eng)/);
  });
});
