import { expect, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { category, comment, post, user } from "@/lib/db/schema";
import { cleanupTestUser, registerUser, signInAs, signOutFromApp, uniqueEmail } from "./helpers";

test.describe("Cross-user ownership", () => {
  const authorEmail = uniqueEmail("owner");
  const readerEmail = uniqueEmail("other");
  const password = "OwnershipPassword123!";
  const suffix = Date.now().toString(36);
  const privateSlug = `e2e-private-${suffix}`;
  const commentBody = `E2E owned comment ${suffix}`;

  test.afterAll(async () => {
    await cleanupTestUser(readerEmail);
    await cleanupTestUser(authorEmail);
  });

  test("another account cannot edit a private post or delete its author's comment", async ({ page, request }) => {
    await registerUser(page, { name: "E2E Owner", email: authorEmail, password });
    await registerUser(page, { name: "E2E Other", email: readerEmail, password });

    const [author] = await db.select({ id: user.id }).from(user).where(eq(user.email, authorEmail)).limit(1);
    const [general] = await db.select({ id: category.id }).from(category).where(eq(category.slug, "general")).limit(1);
    const [published] = await db.select({ id: post.id }).from(post).where(eq(post.slug, "welcome-to-funnyblog")).limit(1);
    expect(author).toBeDefined();
    expect(general).toBeDefined();
    expect(published).toBeDefined();

    const [privatePost] = await db.insert(post).values({
      slug: privateSlug,
      title: "E2E private owner post",
      content: "Private content",
      categoryId: general.id,
      authorId: author.id,
      status: "draft",
    }).returning({ id: post.id });
    await db.insert(comment).values({
      postId: published.id,
      authorId: author.id,
      body: commentBody,
    });

    await signInAs(page, readerEmail, password);
    await page.goto(`/dashboard/posts/${privatePost.id}/edit`);
    await expect(page).toHaveURL(/\/dashboard\/posts$/);
    await expect(page.getByText("E2E private owner post")).toHaveCount(0);
    expect((await request.get(`/api/posts/${privateSlug}`)).status()).toBe(404);

    await page.goto("/posts/welcome-to-funnyblog");
    const commentCard = page.locator("#comments article", { hasText: commentBody });
    await expect(commentCard).toBeVisible();
    await expect(commentCard.getByRole("button", { name: "Delete" })).toHaveCount(0);

    await page.goto("/dashboard");
    await signOutFromApp(page);
    await signInAs(page, authorEmail, password);
    await page.goto(`/dashboard/posts/${privatePost.id}/edit`);
    await expect(page.getByRole("heading", { name: "Edit post" })).toBeVisible();
    await page.goto("/posts/welcome-to-funnyblog");
    const ownedComment = page.locator("#comments article", { hasText: commentBody });
    await expect(ownedComment.getByRole("button", { name: "Delete" })).toBeVisible();
    page.once("dialog", (dialog) => dialog.accept());
    await ownedComment.getByRole("button", { name: "Delete" }).click();
    await expect(ownedComment).not.toBeVisible();
  });
});
