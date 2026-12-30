import { expect, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { category, comment, post, user } from "@/lib/db/schema";
import {
  cleanupTestCategory,
  cleanupTestUser,
  getAdminCredentials,
  registerUser,
  signInAs,
  uniqueEmail,
} from "./helpers";

test.describe("Admin management", () => {
  const managedUserEmail = uniqueEmail("managed");
  const managedUserPassword = "ManagedUser123!";
  const suffix = Date.now().toString(36);
  const categoryName = `E2E Cat ${suffix}`;
  const renamedCategoryName = `E2E Cat Renamed ${suffix}`;
  const adminPostTitle = `E2E admin post ${suffix}`;
  const adminPostSlug = `e2e-admin-post-${suffix}`;
  let categoryPostId: number | null = null;
  let moderationCommentId: number | null = null;

  test.afterAll(async () => {
    if (moderationCommentId !== null) await db.delete(comment).where(eq(comment.id, moderationCommentId));
    if (categoryPostId !== null) await db.delete(post).where(eq(post.id, categoryPostId));
    await db.delete(post).where(eq(post.slug, adminPostSlug));
    await cleanupTestUser(managedUserEmail);
    await cleanupTestCategory(categoryName);
    await cleanupTestCategory(renamedCategoryName);
  });

  test("admin can manage categories, filter posts, and view users", async ({
    page,
  }) => {
    // Create a user to list
    await registerUser(page, {
      name: "E2E Managed User",
      email: managedUserEmail,
      password: managedUserPassword,
    });

    // Sign in as admin
    const admin = getAdminCredentials();
    await signInAs(page, admin.email, admin.password);

    // 1. Admin posts filter tabs
    await page.goto("/admin/posts");
    await expect(page.getByRole("heading", { name: "Posts" })).toBeVisible();
    await page.getByRole("link", { name: "Published" }).click();
    await expect(page).toHaveURL(/status=published/);
    await expect(page.getByText("Welcome to FunnyBlog").first()).toBeVisible();

    // 2. Categories: create, rename, delete
    await page.goto("/admin/categories");
    await page.getByLabel("New category name").fill(categoryName);
    await page.getByRole("button", { name: "Create category" }).click();
    await expect(
      page.getByText(`Category “${categoryName}” created.`),
    ).toBeVisible({ timeout: 15_000 });

    const catRow = page.locator("div.rounded-xl", { hasText: categoryName });
    await catRow.getByLabel(`Rename ${categoryName}`).fill("General");
    await catRow.getByRole("button", { name: "Rename" }).click();
    await expect(page.getByText("A category with that name already exists.")).toBeVisible();
    await catRow.getByLabel(`Rename ${categoryName}`).fill(renamedCategoryName);
    await catRow.getByRole("button", { name: "Rename" }).click();
    await expect(
      page.getByText(`Category renamed to “${renamedCategoryName}”.`),
    ).toBeVisible({ timeout: 15_000 });

    const renamedRow = page.locator("div.rounded-xl", {
      hasText: renamedCategoryName,
    });
    const [managedUser] = await db.select({ id: user.id }).from(user).where(eq(user.email, managedUserEmail)).limit(1);
    const [managedCategory] = await db.select({ id: category.id }).from(category).where(eq(category.name, renamedCategoryName)).limit(1);
    expect(managedUser).toBeDefined();
    expect(managedCategory).toBeDefined();
    const [categoryPost] = await db.insert(post).values({
      slug: `e2e-category-dependency-${suffix}`,
      title: "Temporary category dependency",
      content: "Prevents deleting a category in use.",
      categoryId: managedCategory.id,
      authorId: managedUser.id,
      status: "draft",
    }).returning({ id: post.id });
    categoryPostId = categoryPost.id;
    page.once("dialog", (dialog) => dialog.accept());
    await renamedRow.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("This category still has posts. Move or delete those posts first.")).toBeVisible();
    await db.delete(post).where(eq(post.id, categoryPostId));
    categoryPostId = null;
    page.once("dialog", (dialog) => dialog.accept());
    await renamedRow.getByRole("button", { name: "Delete" }).click();
    await expect(
      page.getByText(renamedCategoryName, { exact: true }),
    ).not.toBeVisible({
      timeout: 15_000,
    });

    // 3. Users are visible without account actions.
    await page.goto("/admin/users");
    const userRow = page.locator("tr", { hasText: managedUserEmail });
    await expect(userRow).toBeVisible();
    await expect(userRow).toContainText("user");
    await expect(page.getByRole("columnheader", { name: "Actions" })).toHaveCount(0);

    // 4. Admin can remove a comment from a published post.
    const [publishedPost] = await db.select({ id: post.id }).from(post).where(eq(post.slug, "welcome-to-funnyblog")).limit(1);
    expect(publishedPost).toBeDefined();
    const [moderationComment] = await db.insert(comment).values({
      postId: publishedPost.id,
      authorId: managedUser.id,
      body: `E2E moderation comment ${suffix}`,
    }).returning({ id: comment.id });
    moderationCommentId = moderationComment.id;
    await page.goto("/admin/comments");
    await expect(page.getByRole("heading", { name: "Comments" })).toBeVisible();
    const commentCard = page.locator("article", { hasText: `E2E moderation comment ${suffix}` });
    await expect(commentCard).toBeVisible();
    page.once("dialog", (dialog) => dialog.accept());
    await commentCard.getByRole("button", { name: "Delete" }).click();
    await expect(commentCard).not.toBeVisible();
    moderationCommentId = null;
  });

  test("admin can publish immediately, unpublish, and delete a post", async ({ page, request }) => {
    const admin = getAdminCredentials();
    await signInAs(page, admin.email, admin.password);
    await page.goto("/dashboard/posts/new");
    await page.getByLabel("Title").fill(adminPostTitle);
    await page.getByLabel("Category").selectOption({ label: "General" });
    await page.getByPlaceholder(/Write in Markdown/).fill("Admin post for publication controls.");
    await page.getByRole("button", { name: "Publish now" }).click();
    await expect(page).toHaveURL(new RegExp(`/posts/${adminPostSlug}$`));
    expect((await request.get(`/api/posts/${adminPostSlug}`)).status()).toBe(200);

    await page.goto("/admin/posts?status=published");
    const adminCard = page.locator("article", { hasText: adminPostTitle });
    await expect(adminCard).toBeVisible();
    await adminCard.getByRole("button", { name: "Unpublish" }).click();
    await expect(adminCard).not.toBeVisible();
    expect((await request.get(`/api/posts/${adminPostSlug}`)).status()).toBe(404);

    await page.goto("/dashboard/posts");
    const draftCard = page.locator("article", { hasText: adminPostTitle });
    await expect(draftCard.getByText("Draft", { exact: true })).toBeVisible();
    page.once("dialog", (dialog) => dialog.accept());
    await draftCard.getByRole("button", { name: "Delete" }).click();
    await expect(draftCard).not.toBeVisible();
  });
});
