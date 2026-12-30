import { expect, test, type Page } from "@playwright/test";

function submitButtonStyles(page: Page) {
  return page.getByRole("button", { name: "Sign in" }).evaluate((el) => {
    const { backgroundColor, textTransform, letterSpacing, boxShadow } =
      getComputedStyle(el);
    return { backgroundColor, textTransform, letterSpacing, boxShadow };
  });
}

test("login looks the same via the menu link as on a direct load", async ({
  page,
}) => {
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  const direct = await submitButtonStyles(page);

  await page.goto("/");
  await page.locator('a[href="#menu"]').click();
  await page.locator('#menu a[href="/login"]').click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();

  // Polled because the button has a color transition.
  await expect.poll(() => submitButtonStyles(page)).toEqual(direct);
});
