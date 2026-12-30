import type { ReactNode } from "react";
import { excerptFromMarkdown } from "@/lib/blog-utils";
import type { PostRow } from "@/lib/queries";
import { formatDateTime } from "@/lib/site";
import { StatusBadge } from "./StatusBadge";

export function PostList({
  posts,
  actions,
  showAuthor = false,
  emptyMessage = "No posts yet.",
}: {
  posts: PostRow[];
  actions: (post: PostRow) => ReactNode;
  showAuthor?: boolean;
  emptyMessage?: string;
}) {
  if (posts.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-stone-300 bg-white px-6 py-10 text-center text-sm text-stone-500">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {posts.map((post) => (
        <article
          key={post.id}
          className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="truncate text-lg font-bold text-stone-900">
                {post.title}
              </h2>
              <p className="mt-0.5 text-xs text-stone-500">
                {post.categoryName}
                {showAuthor ? ` · by ${post.authorName}` : ""} ·{" "}
                {formatDateTime(post.updatedAt)} · {post.likeCount} likes ·{" "}
                {post.commentCount} comments
              </p>
            </div>
            <StatusBadge status={post.status} />
          </div>

          <p className="mt-3 line-clamp-2 text-sm text-stone-600">
            {excerptFromMarkdown(post.content)}
          </p>

          {post.status === "rejected" && post.rejectionReason ? (
            <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              Rejection reason: {post.rejectionReason}
            </p>
          ) : null}

          <div className="mt-4">{actions(post)}</div>
        </article>
      ))}
    </div>
  );
}
