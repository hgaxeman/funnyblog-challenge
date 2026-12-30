import type { Locator, Page, Response } from "@playwright/test";
import { expect } from "@playwright/test";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { category, user } from "@/lib/db/schema";

export function getAdminCredentials() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD must be set in .env.local");
  }
  return { email, password };
}

export function uniqueEmail(prefix: string) {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  return `${prefix}-${suffix}@e2e.funnyblog.test`;
}

export async function cleanupTestUser(email: string) {
  await db.delete(user).where(eq(user.email, email.toLowerCase()));
}

export async function cleanupTestCategory(name: string) {
  await db.delete(category).where(eq(category.name, name));
}

/** Retry only auth requests rejected by the real shared rate limiter. */
export async function submitAuthForm(
  page: Page,
  button: Locator,
  path: string,
): Promise<Response> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const [response] = await Promise.all([
      page.waitForResponse((candidate) => new URL(candidate.url()).pathname === path),
      button.click(),
    ]);
    if (response.status() !== 429) return response;

    const seconds = Number(response.headers()["x-retry-after"]);
    if (attempt === 3 || !Number.isFinite(seconds)) {
      throw new Error(`Auth request ${path} remained rate limited after four attempts.`);
    }
    await page.waitForTimeout(Math.max(1, seconds) * 1000 + 250);
  }
  throw new Error(`Auth request ${path} did not complete.`);
}

export async function signInAs(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  const response = await submitAuthForm(
    page,
    page.getByRole("button", { name: "Sign in" }),
    "/api/auth/sign-in/email",
  );
  expect(response.ok()).toBe(true);
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
}

export async function signOutFromApp(page: Page) {
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
}

export async function registerUser(
  page: Page,
  opts: { name: string; email: string; password: string },
) {
  await page.goto("/register");
  await page.getByLabel("Display name").fill(opts.name);
  await page.getByLabel("Email").fill(opts.email);
  await page.getByLabel("Password").fill(opts.password);
  const response = await submitAuthForm(
    page,
    page.getByRole("button", { name: "Create account" }),
    "/api/auth/sign-up/email",
  );
  expect(response.ok()).toBe(true);
  await expect(page).toHaveURL(/\/dashboard/, {
    timeout: 15_000,
  });
  await signOutFromApp(page);
}
