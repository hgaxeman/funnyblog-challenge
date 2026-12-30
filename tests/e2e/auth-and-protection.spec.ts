import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { user, verification } from "@/lib/db/schema";
import {
  cleanupTestUser,
  registerUser,
  signInAs,
  signOutFromApp,
  submitAuthForm,
  uniqueEmail,
} from "./helpers";

test.describe("Auth and route protection", () => {
  const testEmail = uniqueEmail("auth");
  const resetEmail = uniqueEmail("reset");
  const unverifiedEmail = uniqueEmail("unverified");
  const testPassword = "TestPassword123!";
  const resetToken = randomUUID().replaceAll("-", "");

  test.afterAll(async () => {
    await db.delete(verification).where(eq(verification.identifier, `reset-password:${resetToken}`));
    await cleanupTestUser(resetEmail);
    await cleanupTestUser(unverifiedEmail);
    await cleanupTestUser(testEmail);
  });

  test("new accounts can sign in without email verification", async ({ page }) => {
    await registerUser(page, {
      name: "E2E Unverified User",
      email: unverifiedEmail,
      password: testPassword,
    });
    const [registered] = await db
      .select({ emailVerified: user.emailVerified })
      .from(user)
      .where(eq(user.email, unverifiedEmail))
      .limit(1);
    expect(registered?.emailVerified).toBe(false);
    await signInAs(page, unverifiedEmail, testPassword);
    await expect(page.getByText("Welcome, E2E Unverified User")).toBeVisible();
  });

  test("unauthenticated users are redirected from /dashboard and /admin", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin/);
  });

  test("user can register, sign in, update profile and sign out", async ({
    page,
  }) => {
    await registerUser(page, {
      name: "E2E Auth User",
      email: testEmail,
      password: testPassword,
    });

    await signInAs(page, testEmail, testPassword);
    await expect(page.getByText("Welcome, E2E Auth User")).toBeVisible();

    // Regular user cannot access /admin
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/dashboard/);

    // Update display name on profile
    await page.goto("/dashboard/profile");
    await page.getByLabel("Display name").fill("E2E Renamed User");
    await page.getByRole("button", { name: "Save name" }).click();
    await expect(page.getByText("Display name updated.")).toBeVisible();

    await page.getByLabel("Current password").fill(testPassword);
    await page.getByLabel("New password", { exact: true }).fill("UpdatedPassword123!");
    await page.getByLabel("Confirm new password").fill("UpdatedPassword123!");
    await page.getByRole("button", { name: "Change password" }).click();
    await expect(page.getByText("Password changed.")).toBeVisible();

    await signOutFromApp(page);
    await signInAs(page, testEmail, "UpdatedPassword123!");
    await expect(page.getByText("Welcome, E2E Renamed User")).toBeVisible();
    await signOutFromApp(page);
  });

  test("forgot-password and reset-password pages handle input and missing token", async ({
    page,
  }) => {
    await page.goto("/forgot-password");
    await page.getByLabel("Email").fill("nobody@e2e.funnyblog.test");
    const response = await submitAuthForm(
      page,
      page.getByRole("button", { name: "Send reset link" }),
      "/api/auth/request-password-reset",
    );
    expect(response.ok()).toBe(true);
    await expect(
      page.getByText("If an account exists for that email"),
    ).toBeVisible();

    await page.goto("/reset-password");
    await expect(
      page.getByText("This reset link is missing its token."),
    ).toBeVisible();

    await page.goto("/reset-password?token=invalid-e2e-token");
    await page.getByLabel("New password", { exact: true }).fill("NewPassword123!");
    await page.getByLabel("Confirm new password").fill("DifferentPassword123!");
    await page.getByRole("button", { name: "Reset password" }).click();
    await expect(page.locator('form [role="alert"]')).toContainText("Passwords do not match.");
    await page.getByLabel("Confirm new password").fill("NewPassword123!");
    await page.getByRole("button", { name: "Reset password" }).click();
    await expect(page.locator('form [role="alert"]')).toBeVisible();
  });

  test("a valid reset token changes the password and cannot be reused", async ({ page, request }) => {
    await registerUser(page, {
      name: "E2E Reset User",
      email: resetEmail,
      password: testPassword,
    });
    const [resetUser] = await db.select({ id: user.id }).from(user).where(eq(user.email, resetEmail)).limit(1);
    expect(resetUser).toBeDefined();
    await db.insert(verification).values({
      id: randomUUID(),
      identifier: `reset-password:${resetToken}`,
      value: resetUser.id,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    await page.goto(`/reset-password?token=${resetToken}`);
    await page.getByLabel("New password", { exact: true }).fill("ResetPassword123!");
    await page.getByLabel("Confirm new password").fill("ResetPassword123!");
    await page.getByRole("button", { name: "Reset password" }).click();
    await expect(page.getByText("Password updated. Redirecting to sign in…")).toBeVisible();
    await expect(page).toHaveURL(/\/login$/, { timeout: 5_000 });
    await signInAs(page, resetEmail, "ResetPassword123!");
    await expect(page.getByText("Welcome, E2E Reset User")).toBeVisible();

    const reused = await request.post("/api/auth/reset-password", {
      data: { token: resetToken, newPassword: "ShouldNotWork123!" },
    });
    expect(reused.ok()).toBe(false);
  });
});
