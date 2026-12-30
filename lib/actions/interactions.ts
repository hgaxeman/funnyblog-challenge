"use server";

import { and, count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "../db";
import { comment, post, postLike } from "../db/schema";
import { getCurrentUser, requireUser } from "../authz";

export interface CommentFormState {
  error?: string;
}

export async function toggleLike(
  postId: number,
): Promise<{ liked: boolean; count: number }> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Sign in to like posts.");

  const [target] = await db
    .select({ id: post.id, status: post.status })
    .from(post)
    .where(eq(post.id, postId))
    .limit(1);
  if (!target || target.status !== "published") {
    throw new Error("Post not found.");
  }

  const [existing] = await db
    .select({ id: postLike.id })
    .from(postLike)
    .where(and(eq(postLike.postId, postId), eq(postLike.userId, user.id)))
    .limit(1);

  let liked: boolean;
  if (existing) {
    await db.delete(postLike).where(eq(postLike.id, existing.id));
    liked = false;
  } else {
    await db.insert(postLike).values({ postId, userId: user.id });
    liked = true;
  }

  const [row] = await db
    .select({ value: count().mapWith(Number) })
    .from(postLike)
    .where(eq(postLike.postId, postId));

  return { liked, count: row?.value ?? 0 };
}

export async function createComment(
  postSlug: string,
  _prevState: CommentFormState | undefined,
  formData: FormData,
): Promise<CommentFormState> {
  const user = await requireUser(`/posts/${postSlug}`);
  const body = String(formData.get("body") ?? "").trim();
  if (!body) return { error: "Write a comment first." };
  if (body.length > 1000) return { error: "Comments are capped at 1000 characters." };

  const [target] = await db
    .select({ id: post.id, status: post.status })
    .from(post)
    .where(eq(post.slug, postSlug))
    .limit(1);
  if (!target || target.status !== "published") {
    return { error: "This post is not available for comments." };
  }

  await db.insert(comment).values({
    postId: target.id,
    authorId: user.id,
    body,
  });

  revalidatePath(`/posts/${postSlug}`);
  revalidatePath("/");
  revalidatePath("/dashboard/comments");
  revalidatePath("/admin/comments");
  return {};
}

export async function deleteComment(commentId: number) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const isAdmin = user.role === "admin";

  const [target] = await db
    .select({
      id: comment.id,
      authorId: comment.authorId,
      postSlug: post.slug,
    })
    .from(comment)
    .innerJoin(post, eq(comment.postId, post.id))
    .where(eq(comment.id, commentId))
    .limit(1);
  if (!target) return;
  if (target.authorId !== user.id && !isAdmin) return;

  await db.delete(comment).where(eq(comment.id, commentId));
  revalidatePath(`/posts/${target.postSlug}`);
  revalidatePath("/");
  revalidatePath("/dashboard/comments");
  revalidatePath("/admin/comments");
}
