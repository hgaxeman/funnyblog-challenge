import Link from "next/link";
import { PageHeader } from "@/components/app/AppShell";
import { ConfirmButton } from "@/components/app/ConfirmButton";
import { StatusBadge } from "@/components/app/StatusBadge";
import { deleteComment } from "@/lib/actions/interactions";
import { requireAdminUser } from "@/lib/authz";
import { listComments } from "@/lib/queries";
import { formatDateTime } from "@/lib/site";

// Auth-gated: the session/role check must resolve before this page can render.
export const instant = false;

export default async function AdminCommentsPage() {
  await requireAdminUser("/admin/comments");
  const comments = await listComments({ limit: 100 });

  return (
    <>
      <PageHeader
        title="Comments"
        description="Latest comments across the site. Deleting is immediate and permanent."
      />

      {comments.length === 0 ? (
        <p className="rounded-xl border border-dashed border-stone-300 bg-white px-6 py-10 text-center text-sm text-stone-500">
          No comments yet.
        </p>
      ) : (
        <div className="space-y-3">
          {comments.map((item) => (
            <article
              key={item.id}
              className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.author.avatarUrl}
                    alt=""
                    width={40}
                    height={40}
                    className="rounded-full"
                  />
                  <div className="min-w-0">
                    <p className="text-sm">
                      <strong>{item.author.name}</strong>{" "}
                      <span className="text-stone-500">
                        · {formatDateTime(item.createdAt)}
                      </span>
                    </p>
                    <p className="mt-1 whitespace-pre-line text-stone-800">
                      {item.body}
                    </p>
                    <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-stone-500">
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
                      )}
                      <StatusBadge status={item.postStatus} />
                    </p>
                  </div>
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
