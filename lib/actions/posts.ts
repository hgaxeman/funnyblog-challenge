"use server";

import { and, eq, isNull, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "../db";
import { category, post, type PostStatus } from "../db/schema";
import { getCurrentUser, requireAdminUser, requireUser } from "../authz";
import { slugify } from "../blog-utils";
import { postReviewFingerprint } from "../post-review";

export interface PostFormState {
  error?: string;
}

type Intent = "draft" | "pending" | "published";

function isSafeCoverImageUrl(value: string): boolean {
  if (value === "") return true;
  if (value.startsWith("/") && !value.startsWith("//")) {
    return !/[\\\u0000-\u001f\u007f]/.test(value);
  }
  if (!/^https?:\/\//i.test(value) || /[\\\u0000-\u001f\u007f]/.test(value)) {
    return false;
  }
  try {
    const url = new URL(value);
    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

const postFormSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(200),
  content: z.string().trim().min(1, "Content is required.").max(100_000),
  categoryId: z.coerce.number().int().positive("Choose a category."),
  coverImageUrl: z
    .string()
    .trim()
    .max(2048)
    .refine(isSafeCoverImageUrl, "Cover image must be an uploaded file or an HTTP(S) URL.")
    .optional(),
  intent: z.enum(["draft", "pending", "published"]).default("draft"),
});

function parseIntent(value: FormDataEntryValue | null): Intent {
  return value === "pending" || value === "published" ? value : "draft";
}

function resolveStatus(isAdmin: boolean, intent: Intent): PostStatus {
  if (isAdmin) return intent;
  // Regular users never publish directly: a "publish" intent means
  // "submit for review".
  return intent === "draft" ? "draft" : "pending";
}

async function uniqueSlug(title: string, excludePostId?: number) {
  const base = slugify(title);
  let candidate = base;
  let suffix = 2;
  for (;;) {
    const conditions = [eq(post.slug, candidate)];
    if (excludePostId) conditions.push(ne(post.id, excludePostId));
    const [existing] = await db
      .select({ id: post.id })
      .from(post)
      .where(and(...conditions))
      .limit(1);
    if (!existing) return candidate;
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
}

function refreshPostPaths(slug?: string) {
  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/posts");
  revalidatePath("/admin");
  revalidatePath("/admin/posts");
  if (slug) revalidatePath(`/posts/${slug}`);
}

async function assertCategoryExists(categoryId: number) {
  const [row] = await db
    .select({ id: category.id })
    .from(category)
    .where(eq(category.id, categoryId))
    .limit(1);
  return Boolean(row);
}

export async function createPost(
  _prevState: PostFormState | undefined,
  formData: FormData,
): Promise<PostFormState> {
  const user = await requireUser("/dashboard/posts/new");
  const isAdmin = user.role === "admin";

  const parsed = postFormSchema.safeParse({
    title: formData.get("title"),
    content: formData.get("content"),
    categoryId: formData.get("categoryId"),
    coverImageUrl: formData.get("coverImageUrl") ?? "",
    intent: parseIntent(formData.get("intent")),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid post." };
  }
  if (!(await assertCategoryExists(parsed.data.categoryId))) {
    return { error: "Choose a valid category." };
  }

  const status = resolveStatus(isAdmin, parsed.data.intent);
  const slug = await uniqueSlug(parsed.data.title);
  const now = new Date();

  await db.insert(post).values({
    slug,
    title: parsed.data.title,
    content: parsed.data.content,
    coverImageUrl: parsed.data.coverImageUrl || null,
    categoryId: parsed.data.categoryId,
    authorId: user.id,
    status,
    rejectionReason: null,
    slugLocked: status === "published",
    publishedAt: status === "published" ? now : null,
  });

  refreshPostPaths(slug);
  redirect(status === "published" ? `/posts/${slug}` : "/dashboard/posts");
}

export async function updatePost(
  postId: number,
  _prevState: PostFormState | undefined,
  formData: FormData,
): Promise<PostFormState> {
  const user = await requireUser("/dashboard/posts");
  const isAdmin = user.role === "admin";

  const [current] = await db
    .select()
    .from(post)
    .where(eq(post.id, postId))
    .limit(1);
  if (!current) return { error: "Post not found." };
  if (current.authorId !== user.id && !isAdmin) {
    return { error: "You can only edit your own posts." };
  }

  const parsed = postFormSchema.safeParse({
    title: formData.get("title"),
    content: formData.get("content"),
    categoryId: formData.get("categoryId"),
    coverImageUrl: formData.get("coverImageUrl") ?? "",
    intent: parseIntent(formData.get("intent")),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid post." };
  }
  if (!(await assertCategoryExists(parsed.data.categoryId))) {
    return { error: "Choose a valid category." };
  }

  const status = resolveStatus(isAdmin, parsed.data.intent);
  const slug = current.slugLocked
    ? current.slug
    : parsed.data.title === current.title
      ? current.slug
      : await uniqueSlug(parsed.data.title, postId);

  const publishedAt =
    status === "published"
      ? current.status === "published" && current.publishedAt
        ? current.publishedAt
        : new Date()
      : null;

  await db
    .update(post)
    .set({
      title: parsed.data.title,
      content: parsed.data.content,
      coverImageUrl: parsed.data.coverImageUrl || null,
      categoryId: parsed.data.categoryId,
      status,
      slug,
      slugLocked: current.slugLocked || status === "published",
      publishedAt,
      rejectionReason:
        status === "pending" || status === "published"
          ? null
          : current.rejectionReason,
      updatedAt: new Date(),
    })
    .where(eq(post.id, postId));

  refreshPostPaths(slug);
  redirect(status === "published" ? `/posts/${slug}` : "/dashboard/posts");
}

export async function submitPost(postId: number) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/posts");
  const isAdmin = user.role === "admin";

  const [current] = await db
    .select()
    .from(post)
    .where(eq(post.id, postId))
    .limit(1);
  if (!current) return;
  if (current.authorId !== user.id && !isAdmin) return;
  if (current.status !== "draft" && current.status !== "rejected") return;

  await db
    .update(post)
    .set({
      status: isAdmin ? "published" : "pending",
      publishedAt: isAdmin ? new Date() : null,
      slugLocked: isAdmin ? true : current.slugLocked,
      rejectionReason: null,
      updatedAt: new Date(),
    })
    .where(eq(post.id, postId));

  refreshPostPaths(current.slug);
}

export async function approvePost(postId: number, reviewedFingerprint: string) {
  await requireAdminUser("/admin/posts");
  const [current] = await db
    .select()
    .from(post)
    .where(eq(post.id, postId))
    .limit(1);
  if (!current) return;
  if (postReviewFingerprint(current) !== reviewedFingerprint) return;

  await db
    .update(post)
    .set({
      status: "published",
      publishedAt:
        current.status === "published" && current.publishedAt
          ? current.publishedAt
          : new Date(),
      slugLocked: true,
      rejectionReason: null,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(post.id, postId),
        eq(post.status, current.status),
        eq(post.slug, current.slug),
        eq(post.title, current.title),
        eq(post.content, current.content),
        eq(post.categoryId, current.categoryId),
        current.coverImageUrl === null
          ? isNull(post.coverImageUrl)
          : eq(post.coverImageUrl, current.coverImageUrl),
      ),
    );

  refreshPostPaths(current.slug);
}

export async function rejectPost(postId: number, formData: FormData) {
  await requireAdminUser("/admin/posts");
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 500);

  const [current] = await db
    .select()
    .from(post)
    .where(eq(post.id, postId))
    .limit(1);
  if (!current) return;

  await db
    .update(post)
    .set({
      status: "rejected",
      rejectionReason: reason || null,
      publishedAt: null,
      updatedAt: new Date(),
    })
    .where(eq(post.id, postId));

  refreshPostPaths(current.slug);
}

export async function unpublishPost(postId: number) {
  await requireAdminUser("/admin/posts");
  const [current] = await db
    .select()
    .from(post)
    .where(eq(post.id, postId))
    .limit(1);
  if (!current) return;

  await db
    .update(post)
    .set({ status: "draft", publishedAt: null, updatedAt: new Date() })
    .where(eq(post.id, postId));

  refreshPostPaths(current.slug);
}

export async function deletePost(postId: number) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/posts");
  const isAdmin = user.role === "admin";

  const [current] = await db
    .select()
    .from(post)
    .where(eq(post.id, postId))
    .limit(1);
  if (!current) return;
  if (current.authorId !== user.id && !isAdmin) return;

  await db.delete(post).where(eq(post.id, postId));
  refreshPostPaths(current.slug);
}
