import Link from "next/link";
import { PageHeader } from "@/components/app/AppShell";
import { ConfirmButton } from "@/components/app/ConfirmButton";
import { deleteComment } from "@/lib/actions/interactions";
import { requireUser } from "@/lib/authz";
import { listComments } from "@/lib/queries";
import { formatDateTime } from "@/lib/site";

// Auth-gated: the session check must resolve before this page can render.
export const instant = false;

export default async function MyCommentsPage() {
  const user = await requireUser("/dashboard/comments");
  const comments = await listComments({ authorId: user.id, limit: 200 });

  return (
    <>
      <PageHeader
        title="My comments"
        description="Comments appear immediately and can be deleted here."
      />

      {comments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white px-6 py-10 text-center text-sm text-stone-500">
          No comments yet. Join a conversation on the{" "}
          <Link href="/" className="font-semibold text-stone-900 underline">
            home feed
          </Link>
          .
        </div>
      ) : (
        <div className="space-y-4">
          {comments.map((item) => (
            <article
              key={item.id}
              className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="whitespace-pre-line text-stone-800">
                    {item.body}
                  </p>
                  <p className="mt-2 text-xs text-stone-500">
                    on{" "}
                    {item.postStatus === "published" ? (
                      <Link
                        href={`/posts/${item.postSlug}#comments`}
                        className="font-semibold text-stone-700 underline"
                      >
                        {item.postTitle}
                      </Link>
                    ) : (
                      <span className="font-semibold">{item.postTitle}</span>
                    )}{" "}
                    · {formatDateTime(item.createdAt)}
                  </p>
                </div>
                <form action={deleteComment.bind(null, item.id)}>
                  <ConfirmButton
                    confirmMessage="Delete this comment?"
                    className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-sm font-semibold text-red-700 transition hover:bg-red-50"
                  >
                    Delete
                  </ConfirmButton>
                </form>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
