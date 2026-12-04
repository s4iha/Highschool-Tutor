import { test, expect } from "@playwright/test";

test.describe("Registration Viewport Fit & OAuth Recovery (FR-004, FR-015)", () => {
  for (const vp of [
    { name: "laptop 1280x720", width: 1280, height: 720 },
    { name: "desktop 1440x900", width: 1440, height: 900 },
  ]) {
    test(`fits entire registration form without vertical scrolling at ${vp.name}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/register", { waitUntil: "networkidle" });

      const fullName = page.locator("#auth-fullname");
      const email = page.locator("#auth-email");
      const password = page.locator("#auth-password");
      const confirm = page.locator("#auth-confirm-password");
      const terms = page.locator("#accept-terms");
      const submitBtn = page.getByRole("button", { name: /create account/i });
      const googleBtn = page.getByRole("button", { name: /google/i });

      await expect(fullName).toBeVisible();
      await expect(email).toBeVisible();
      await expect(password).toBeVisible();
      await expect(confirm).toBeVisible();
      await expect(terms).toBeVisible();
      await expect(submitBtn).toBeVisible();
      await expect(googleBtn).toBeVisible();

      // Trigger password strength meter and confirm no viewport overflow
      await password.fill("StrongPass1!");
      const metrics = await page.evaluate(() => ({
        docScrollHeight: document.documentElement.scrollHeight,
        innerHeight: window.innerHeight,
        googleBottom: document
          .querySelector('button[type="button"]:has(svg)')
          ?.getBoundingClientRect().bottom,
      }));

      expect(metrics.docScrollHeight).toBeLessThanOrEqual(metrics.innerHeight + 2);
      if (metrics.googleBottom) {
        expect(metrics.googleBottom).toBeLessThanOrEqual(metrics.innerHeight);
      }
    });
  }

  test("stacks registration cleanly on 390x844 mobile without horizontal overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/register", { waitUntil: "networkidle" });
    const overflowX = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflowX).toBe(false);
    await expect(page.locator("#auth-fullname")).toBeVisible();
    await expect(page.getByRole("button", { name: /create account/i })).toBeVisible();
  });

  test("displays friendly recovery message on /login?error=invalid_code", async ({
    page,
  }) => {
    await page.goto("/login?error=invalid_code", { waitUntil: "networkidle" });
    const alert = page.getByTestId("auth-form-error");
    await expect(alert).toBeVisible();
    await expect(alert).toHaveAttribute("role", "alert");
    await expect(alert).toContainText(/Google sign-in session expired/i);
    await expect(alert).not.toContainText("CODE: invalid_code");
  });
});
