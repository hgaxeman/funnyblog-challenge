import { config } from "dotenv";

config({ path: ".env.local" });
config();

const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD;
const adminName = process.env.ADMIN_NAME?.trim() || "Admin";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local first.");
}
if (!adminEmail || !adminPassword) {
  throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD must be set in .env.local.");
}
if (adminPassword.length < 8) {
  throw new Error("ADMIN_PASSWORD must be at least 8 characters long.");
}

const { eq } = await import("drizzle-orm");
const { db } = await import("../lib/db/index");
const schema = await import("../lib/db/schema");
const { auth } = await import("../lib/auth");

/* Create the initial admin before public registration. */
let [adminUser] = await db
  .select({ id: schema.user.id, role: schema.user.role })
  .from(schema.user)
  .where(eq(schema.user.email, adminEmail))
  .limit(1);

if (!adminUser) {
  const [firstUser] = await db.select({ id: schema.user.id }).from(schema.user).limit(1);
  if (firstUser) {
    throw new Error("Seed the configured ADMIN_EMAIL before registering any other account.");
  }
  const result = await auth.api.signUpEmail({
    body: { name: adminName, email: adminEmail, password: adminPassword },
  });
  const userId = (result as { user?: { id?: string } }).user?.id;
  if (!userId) throw new Error("Failed to create the admin user.");
  adminUser = { id: userId, role: "admin" };
  console.log(`Created admin user ${adminEmail}`);
} else if (adminUser.role !== "admin") {
  throw new Error("The configured ADMIN_EMAIL already exists without the admin role.");
}

await db
  .update(schema.user)
  .set({ role: "admin", emailVerified: true, banned: false })
  .where(eq(schema.user.id, adminUser.id));
console.log(`Admin ready: ${adminEmail}`);

/* Categories */
const categoryDefs = [
  { name: "General", slug: "general" },
  { name: "Culture", slug: "culture" },
  { name: "Technology", slug: "technology" },
  { name: "Life", slug: "life" },
];

for (const def of categoryDefs) {
  await db
    .insert(schema.category)
    .values(def)
    .onConflictDoNothing({ target: schema.category.slug });
}

const categoryRows = await db.select().from(schema.category);
const categoryIdBySlug = new Map(
  categoryRows.map((row) => [row.slug, row.id]),
);

/* Demo posts adapted from the template */
const demoPosts = [
  {
    slug: "welcome-to-funnyblog",
    title: "Welcome to FunnyBlog",
    coverImageUrl: "/images/pic01.jpg",
    categorySlug: "general",
    daysAgo: 2,
    content: `FunnyBlog is up and running. Anyone can register, write a post in Markdown, and send it for approval — once an admin publishes it, it appears here on the home feed.

## How it works

- **Write in Markdown** with a live preview, and upload cover or inline images.
- **Drafts stay private** until you submit them for review.
- **Readers can like and comment** as soon as a post is published.

The home page keeps the classic editorial layout of the template this blog was built from: featured stories in the main column, recent posts in the sidebar, and a simple search box up top.

> This post is seeded demo content. Create your own account, draft something funnier, and submit it for approval.`,
  },
  {
    slug: "notes-on-writing-every-day",
    title: "Notes on writing every day",
    coverImageUrl: "/images/pic02.jpg",
    categorySlug: "culture",
    daysAgo: 6,
    content: `Writing a little every day beats writing a lot once in a while, mostly because the habit removes the drama from starting.

## A small routine

1. Open a blank draft and set a timer for twenty minutes.
2. Write the worst paragraph first — it is easier to fix than a blank page.
3. Stop while the next sentence is still obvious, so tomorrow starts warm.

None of this requires inspiration. It only requires showing up, which any tool that keeps drafts private and publishing lightweight makes easier.

Posts here go through a quick approval step, so drafts can be messy without any risk of embarrassing anyone in public.`,
  },
  {
    slug: "why-markdown-wins",
    title: "Why Markdown wins for a small blog",
    coverImageUrl: "/images/pic03.jpg",
    categorySlug: "technology",
    daysAgo: 11,
    content: `Markdown is boring in the best possible way: plain text, portable forever, and readable even when no renderer is around.

## What you get

- **No database lock-in for content** — posts are stored as text.
- **Safe rendering** — raw HTML is not executed, so a post cannot hijack the page.
- **Images anywhere** — upload a cover image, or drop inline images straight into the text.

Rich-text editors feel familiar, but they hide a lot of machinery behind the toolbar. For a personal or community blog, Markdown plus a preview pane is usually all the editor anyone needs.`,
  },
];

let inserted = 0;
for (const demo of demoPosts) {
  const [existing] = await db
    .select({ id: schema.post.id })
    .from(schema.post)
    .where(eq(schema.post.slug, demo.slug))
    .limit(1);
  if (existing) continue;

  const categoryId = categoryIdBySlug.get(demo.categorySlug);
  if (!categoryId) throw new Error(`Missing category ${demo.categorySlug}`);

  const publishedAt = new Date(Date.now() - demo.daysAgo * 24 * 60 * 60 * 1000);
  await db.insert(schema.post).values({
    slug: demo.slug,
    title: demo.title,
    content: demo.content,
    coverImageUrl: demo.coverImageUrl,
    categoryId,
    authorId: adminUser.id,
    status: "published",
    slugLocked: true,
    publishedAt,
    createdAt: publishedAt,
    updatedAt: publishedAt,
  });
  inserted += 1;
}

console.log(
  `Seed complete: ${categoryDefs.length} categories ensured, ${inserted} demo post(s) inserted.`,
);
process.exit(0);
