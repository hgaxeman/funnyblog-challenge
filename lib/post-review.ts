import { createHash } from "node:crypto";
import type { PostStatus } from "./db/schema";

interface ReviewablePost {
  slug: string;
  title: string;
  content: string;
  coverImageUrl: string | null;
  categoryId: number;
  status: PostStatus;
  updatedAt: Date;
}

/** Identifies exactly the post revision rendered on the admin review page. */
export function postReviewFingerprint(post: ReviewablePost): string {
  return createHash("sha256")
    .update(
      JSON.stringify([
        post.slug,
        post.title,
        post.content,
        post.coverImageUrl,
        post.categoryId,
        post.status,
        post.updatedAt.toISOString(),
      ]),
    )
    .digest("hex");
}
