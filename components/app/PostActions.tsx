import Link from "next/link";
import {
  approvePost,
  deletePost,
  rejectPost,
  submitPost,
  unpublishPost,
} from "@/lib/actions/posts";
import type { PostRow } from "@/lib/queries";
import { postReviewFingerprint } from "@/lib/post-review";
import { ConfirmButton } from "./ConfirmButton";

const primaryClass =
  "rounded-lg bg-stone-900 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-stone-700";
const secondaryClass =
  "rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm font-semibold text-stone-800 transition hover:bg-stone-100";
const dangerClass =
  "rounded-lg border border-red-200 bg-white px-3 py-1.5 text-sm font-semibold text-red-700 transition hover:bg-red-50";

export function DashboardPostActions({
  post,
  viewerIsAdmin = false,
}: {
  post: PostRow;
  viewerIsAdmin?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link href={`/dashboard/posts/${post.id}/edit`} className={secondaryClass}>
        Edit
      </Link>

      {post.status === "draft" || post.status === "rejected" ? (
        <form action={submitPost.bind(null, post.id)}>
          <button type="submit" className={primaryClass}>
            {viewerIsAdmin ? "Publish now" : "Submit for review"}
          </button>
        </form>
      ) : null}

      {post.status === "published" ? (
        <Link href={`/posts/${post.slug}`} className={primaryClass}>
          View post
        </Link>
      ) : null}

      <form action={deletePost.bind(null, post.id)}>
        <ConfirmButton
          className={dangerClass}
          confirmMessage="Delete this post permanently?"
        >
          Delete
        </ConfirmButton>
      </form>
    </div>
  );
}

export function AdminPostActions({ post }: { post: PostRow }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link href={`/dashboard/posts/${post.id}/edit`} className={secondaryClass}>
        Edit
      </Link>

      {post.status !== "published" ? (
        <form action={approvePost.bind(null, post.id, postReviewFingerprint(post))}>
          <button type="submit" className={primaryClass}>
            Publish
          </button>
        </form>
      ) : (
        <form action={unpublishPost.bind(null, post.id)}>
          <button type="submit" className={secondaryClass}>
            Unpublish
          </button>
        </form>
      )}

      {post.status === "pending" ? (
        <details className="rounded-lg border border-red-200 bg-white px-3 py-1.5">
          <summary className="cursor-pointer text-sm font-semibold text-red-700">
            Reject…
          </summary>
          <form
            action={rejectPost.bind(null, post.id)}
            className="mt-2 flex flex-wrap items-center gap-2 pb-1"
          >
            <input
              type="text"
              name="reason"
              maxLength={500}
              placeholder="Reason for the author (optional)"
              className="w-64 rounded-md border border-stone-300 px-2 py-1.5 text-sm"
            />
            <ConfirmButton
              className={dangerClass}
              confirmMessage="Reject this post?"
            >
              Reject post
            </ConfirmButton>
          </form>
        </details>
      ) : null}

      {post.status === "published" ? (
        <Link href={`/posts/${post.slug}`} className={secondaryClass}>
          View
        </Link>
      ) : null}

      <form action={deletePost.bind(null, post.id)}>
        <ConfirmButton
          className={dangerClass}
          confirmMessage="Delete this post permanently?"
        >
          Delete
        </ConfirmButton>
      </form>
    </div>
  );
}
