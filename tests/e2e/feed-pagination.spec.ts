import { expect, test } from "@playwright/test";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { category, post, user } from "@/lib/db/schema";
import { getAdminCredentials } from "./helpers";

test("search results paginate while preserving the query", async ({ page, request }) => {
  const admin = getAdminCredentials();
  const [author] = await db.select({ id: user.id }).from(user).where(eq(user.email, admin.email)).limit(1);
  const [general] = await db.select({ id: category.id }).from(category).where(eq(category.slug, "general")).limit(1);
  expect(author).toBeDefined();
  expect(general).toBeDefined();

  const suffix = Date.now().toString(36);
  const query = `e2e-page-${suffix}`;
  let ids: number[] = [];
  try {
    const rows = await db.insert(post).values(
      Array.from({ length: 6 }, (_, index) => ({
        slug: `${query}-${index}`,
        title: `${query} story ${index}`,
        content: "Temporary pagination test post.",
        categoryId: general.id,
        authorId: author.id,
        status: "published" as const,
        publishedAt: new Date(Date.now() + index * 1000),
        slugLocked: true,
      })),
    ).returning({ id: post.id });
    ids = rows.map((row) => row.id);

    await page.goto(`/?q=${query}`);
    await expect(page.locator("#main article.post")).toHaveCount(6);
    await page.getByRole("link", { name: "Next Page" }).click();
    await expect(page).toHaveURL(new RegExp(`q=${query}.*page=2`));
    await expect(page.locator("#main article.post")).toHaveCount(2);
    await page.getByRole("link", { name: "Previous Page" }).click();
    await expect(page).toHaveURL(new RegExp(`q=${query}(?!.*page=)`));

    const api = await request.get(`/api/posts?q=${query}&page=2&perPage=5`);
    expect(api.status()).toBe(200);
    expect((await api.json()).data).toHaveLength(1);
  } finally {
    if (ids.length > 0) await db.delete(post).where(inArray(post.id, ids));
  }
});
