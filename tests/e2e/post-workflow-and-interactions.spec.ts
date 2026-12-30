import { expect, test } from "@playwright/test";
import {
  cleanupTestUser,
  getAdminCredentials,
  registerUser,
  signInAs,
  signOutFromApp,
  uniqueEmail,
} from "./helpers";

test.describe("Post approval workflow, likes and comments", () => {
  const authorEmail = uniqueEmail("author");
  const authorPassword = "AuthorPassword123!";
  const uniqueSuffix = Date.now().toString(36);
  const postTitle = `E2E Workflow Post ${uniqueSuffix}`;
  const postSlug = `e2e-workflow-post-${uniqueSuffix}`;

  test.afterAll(async () => {
    await cleanupTestUser(authorEmail);
  });

  test("draft -> pending -> reject -> resubmit -> publish -> like & comment -> edit reverts to pending", async ({
    page,
    request,
  }) => {
    // 1. Register and sign in as regular user
    await registerUser(page, {
      name: "E2E Author",
      email: authorEmail,
      password: authorPassword,
    });
    await signInAs(page, authorEmail, authorPassword);

    // 2. Create a draft post
    await page.goto("/dashboard/posts/new");
    await page.getByLabel("Title").fill(postTitle);
    await page.getByLabel("Category").selectOption({ label: "General" });
    await page
      .getByPlaceholder(/Write in Markdown/)
      .fill("Initial **draft** body for E2E testing.");
    const coverInput = page.locator('input[type="file"]').first();
    await coverInput.setInputFiles({ name: "not-an-image.txt", mimeType: "text/plain", buffer: Buffer.from("not an image") });
    await expect(page.locator('form [role="alert"]')).toContainText("Choose an image file");
    await coverInput.setInputFiles({ name: "too-large.png", mimeType: "image/png", buffer: Buffer.alloc(10 * 1024 * 1024 + 1) });
    await expect(page.locator('form [role="alert"]')).toContainText("10 MB or smaller");
    await page.getByRole("button", { name: "Preview" }).click();
    await expect(page.locator(".prose-body strong")).toHaveText("draft");
    await page.getByRole("button", { name: "Write" }).click();
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page).toHaveURL(/\/dashboard\/posts/, { timeout: 15_000 });

    const draftCard = page.locator("article", { hasText: postTitle });
    await expect(draftCard).toBeVisible();
    await expect(draftCard.getByText("Draft", { exact: true })).toBeVisible();

    // 3. Submit draft for admin review
    await draftCard.getByRole("button", { name: "Submit for review" }).click();
    await expect(draftCard.getByText("Pending review")).toBeVisible({
      timeout: 15_000,
    });

    await draftCard.getByRole("link", { name: "Edit" }).click();
    await expect(page.getByText("This post is waiting for admin approval.")).toBeVisible();
    await page.getByRole("button", { name: "Withdraw to draft" }).click();
    await expect(page).toHaveURL(/\/dashboard\/posts/, { timeout: 15_000 });
    await expect(draftCard.getByText("Draft", { exact: true })).toBeVisible();
    await draftCard.getByRole("button", { name: "Submit for review" }).click();
    await expect(draftCard.getByText("Pending review")).toBeVisible({ timeout: 15_000 });

    // Pending post must not appear in public REST API
    const pendingApiRes = await request.get(`/api/posts/${postSlug}`);
    expect(pendingApiRes.status()).toBe(404);

    await signOutFromApp(page);

    // 4. Admin rejects the post with a reason
    const admin = getAdminCredentials();
    await signInAs(page, admin.email, admin.password);
    await page.goto("/admin");

    const adminCard = page.locator("article", { hasText: postTitle });
    await expect(adminCard).toBeVisible();

    page.once("dialog", (dialog) => dialog.accept());
    await adminCard.getByText("Reject…").click();
    await adminCard
      .getByPlaceholder("Reason for the author (optional)")
      .fill("Please add more detail.");
    await adminCard.getByRole("button", { name: "Reject post" }).click();
    await expect(adminCard).not.toBeVisible({ timeout: 15_000 });

    await signOutFromApp(page);

    // 5. Author sees Rejected status, edits, and resubmits
    await signInAs(page, authorEmail, authorPassword);
    await page.goto("/dashboard/posts");
    const rejectedCard = page.locator("article", { hasText: postTitle });
    await expect(rejectedCard.getByText("Rejected")).toBeVisible();

    await rejectedCard.getByRole("link", { name: "Edit" }).click();
    await expect(page.getByText("Please add more detail.")).toBeVisible();
    await page
      .getByPlaceholder(/Write in Markdown/)
      .fill("Updated **published** body with plenty of detail.");
    await page.getByRole("button", { name: "Submit for review" }).click();
    await expect(page).toHaveURL(/\/dashboard\/posts/, { timeout: 15_000 });

    await signOutFromApp(page);

    // 6. Admin approves and publishes the post
    await signInAs(page, admin.email, admin.password);
    await page.goto("/admin");
    const resubmittedCard = page.locator("article", { hasText: postTitle });
    await expect(resubmittedCard).toBeVisible();
    await resubmittedCard.getByRole("button", { name: "Publish" }).click();
    await expect(resubmittedCard).not.toBeVisible({ timeout: 15_000 });

    await signOutFromApp(page);

    // 7. Published post is live on public API and post page
    const publishedApiRes = await request.get(`/api/posts/${postSlug}`);
    expect(publishedApiRes.status()).toBe(200);

    await signInAs(page, authorEmail, authorPassword);
    await page.goto(`/posts/${postSlug}`);
    await expect(page.getByRole("heading", { name: postTitle })).toBeVisible();

    // 8. Like toggle
    const likeBtn = page.getByRole("button", { name: "Like this post" });
    await expect(likeBtn).toHaveText("0");
    await likeBtn.click();
    await expect(
      page.getByRole("button", { name: "Unlike this post" }),
    ).toHaveText("1");
    await expect(page.getByRole("button", { name: "Unlike this post" })).toHaveAttribute("aria-busy", "false");
    await page.getByRole("button", { name: "Unlike this post" }).click();
    await expect(page.getByRole("button", { name: "Like this post" })).toHaveText("0");

    // 9. Post a comment and delete it
    await page.getByPlaceholder("Write a comment…").fill("Great E2E post!");
    await page.getByRole("button", { name: "Post comment" }).click();
    await expect(page.getByText("Great E2E post!")).toBeVisible({
      timeout: 15_000,
    });

    page.once("dialog", (dialog) => dialog.accept());
    await page
      .locator("#comments article", { hasText: "Great E2E post!" })
      .getByRole("button", { name: "Delete" })
      .click();
    await expect(page.getByText("Great E2E post!")).not.toBeVisible({
      timeout: 15_000,
    });

    await page.getByPlaceholder("Write a comment…").fill("Dashboard deletion test");
    await page.getByRole("button", { name: "Post comment" }).click();
    await expect(page.getByText("Dashboard deletion test")).toBeVisible();
    await page.goto("/dashboard/comments");
    const myComment = page.locator("article", { hasText: "Dashboard deletion test" });
    await expect(myComment).toBeVisible();
    page.once("dialog", (dialog) => dialog.accept());
    await myComment.getByRole("button", { name: "Delete" }).click();
    await expect(myComment).not.toBeVisible();

    // 10. Regular user edits published post -> reverts to pending
    await page.goto("/dashboard/posts");
    await page
      .locator("article", { hasText: postTitle })
      .getByRole("link", { name: "Edit" })
      .click();
    await page
      .getByPlaceholder(/Write in Markdown/)
      .fill("Edited after publication.");
    await page
      .getByRole("button", { name: "Save & submit for review" })
      .click();
    await expect(page).toHaveURL(/\/dashboard\/posts/, { timeout: 15_000 });
    await expect(
      page
        .locator("article", { hasText: postTitle })
        .getByText("Pending review"),
    ).toBeVisible();

    const revertedApiRes = await request.get(`/api/posts/${postSlug}`);
    expect(revertedApiRes.status()).toBe(404);
  });
});
