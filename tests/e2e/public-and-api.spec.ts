import { expect, test } from "@playwright/test";

test.describe("Public pages and REST API", () => {
  test("home page renders FunnyBlog branding, seeded posts, sidebar and search", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page.locator("#header h1")).toContainText("FunnyBlog");
    await expect(page.getByText("Welcome to FunnyBlog").first()).toBeVisible();
    await expect(page.locator("#sidebar")).toBeVisible();

    // Search filters the home feed via /?q=
    await page.goto("/?q=markdown");
    await expect(page.getByText("Results for “markdown”")).toBeVisible();
    await expect(
      page.getByText("Why Markdown wins for a small blog").first(),
    ).toBeVisible();
  });

  test("single post page renders Markdown content, stats and comments section", async ({
    page,
  }) => {
    await page.goto("/posts/welcome-to-funnyblog");

    await expect(
      page.getByRole("heading", { name: "Welcome to FunnyBlog" }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "How it works" })).toBeVisible();
    await expect(page.locator("#comments")).toBeVisible();
    await expect(page.getByText("Sign in to join the discussion.")).toBeVisible();
  });

  test("unknown post slug shows not-found page", async ({ page }) => {
    await page.goto("/posts/this-slug-does-not-exist-e2e");
    await expect(
      page.getByRole("heading", { name: "Page not found" }),
    ).toBeVisible();
  });

  test("public REST API returns published posts and 404 for unknown slug", async ({
    request,
  }) => {
    const listRes = await request.get("/api/posts");
    expect(listRes.status()).toBe(200);
    const listJson = await listRes.json();
    expect(listJson.pagination.total).toBeGreaterThanOrEqual(3);
    expect(Array.isArray(listJson.data)).toBe(true);

    const searchRes = await request.get("/api/posts?q=markdown");
    expect(searchRes.status()).toBe(200);
    const searchJson = await searchRes.json();
    expect(
      searchJson.data.some(
        (p: { slug: string }) => p.slug === "why-markdown-wins",
      ),
    ).toBe(true);

    const detailRes = await request.get("/api/posts/welcome-to-funnyblog");
    expect(detailRes.status()).toBe(200);
    const detailJson = await detailRes.json();
    expect(detailJson.data.title).toBe("Welcome to FunnyBlog");
    expect(Array.isArray(detailJson.data.comments)).toBe(true);

    const missingRes = await request.get("/api/posts/does-not-exist-e2e");
    expect(missingRes.status()).toBe(404);
  });

  test("empty search and invalid page values stay safe", async ({ page, request }) => {
    await page.goto("/?q=unlikely-e2e-search-phrase");
    await expect(page.getByRole("heading", { name: "No posts yet" })).toBeVisible();
    await expect(page.getByText("Try a different search term.")).toBeVisible();

    for (const value of ["0", "1001", "1junk", "999999999999999999999"]) {
      const response = await request.get(`/api/posts?page=${value}`);
      expect(response.status()).toBe(400);
    }
    const clamped = await request.get("/api/posts?perPage=999");
    expect(clamped.status()).toBe(200);
    expect((await clamped.json()).pagination.perPage).toBe(20);
  });

  test("guest prompts and navigation reach the right routes", async ({ page }) => {
    await page.goto("/posts/welcome-to-funnyblog");
    await expect(page.getByRole("link", { name: "Sign in to like this post" })).toHaveAttribute("href", /\/login\?next=/);
    await expect(page.getByRole("link", { name: "Sign in" }).last()).toHaveAttribute("href", /\/login\?next=/);

    await page.goto("/");
    await page.locator('a[href="#menu"]').click();
    await expect(page.locator("#menu")).toHaveAttribute("aria-hidden", "false");
    await page.locator('#menu a[href="/register"]').click();
    await expect(page).toHaveURL(/\/register$/);
  });

  test("security headers and upload endpoint reject unauthenticated requests", async ({ request }) => {
    const home = await request.get("/");
    const csp = home.headers()["content-security-policy"];
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");

    const invalid = await request.post("/api/uploads", { data: {} });
    expect(invalid.status()).toBe(400);
    const unauthenticated = await request.post("/api/uploads", {
      data: {
        type: "blob.generate-client-token",
        payload: { pathname: "covers/e2e.png", clientPayload: null, multipart: false },
      },
    });
    expect(unauthenticated.status()).toBe(401);
    expect((await unauthenticated.json()).error).toContain("Sign in");
  });
});
