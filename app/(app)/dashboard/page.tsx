import Link from "next/link";
import { PageHeader } from "@/components/app/AppShell";
import { DashboardPostActions } from "@/components/app/PostActions";
import { PostList } from "@/components/app/PostList";
import { requireUser } from "@/lib/authz";
import {
  getDashboardStats,
  listComments,
  listPostsForDashboard,
} from "@/lib/queries";
import { formatDateTime } from "@/lib/site";

// Auth-gated: the session check must resolve before this page can render.
export const instant = false;

export default async function DashboardPage() {
  const user = await requireUser("/dashboard");
  const [stats, posts, comments] = await Promise.all([
    getDashboardStats(user.id),
    listPostsForDashboard(user.id),
    listComments({ authorId: user.id, limit: 5 }),
  ]);

  const cards = [
    { label: "Drafts", value: stats.draft },
    { label: "Pending review", value: stats.pending },
    { label: "Published", value: stats.published },
    { label: "Rejected", value: stats.rejected },
    { label: "Comments by you", value: stats.comments },
  ];

  return (
    <>
      <PageHeader
        title={`Welcome, ${user.name}`}
        description="Draft, submit and follow your FunnyBlog posts here."
      >
        <Link
          href="/dashboard/posts/new"
          className="rounded-lg bg-stone-900 px-4 py-2.5 font-semibold text-white shadow-sm transition hover:bg-stone-700"
        >
          New post
        </Link>
      </PageHeader>

      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm"
          >
            <p className="text-2xl font-black">{card.value}</p>
            <p className="text-sm text-stone-500">{card.label}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold">Recent posts</h2>
            <Link
              href="/dashboard/posts"
              className="text-sm font-semibold text-stone-700 underline"
            >
              View all
            </Link>
          </div>
          <PostList
            posts={posts.slice(0, 5)}
            emptyMessage="No posts yet. Write your first draft."
            actions={(post) => (
              <DashboardPostActions
                post={post}
                viewerIsAdmin={user.role === "admin"}
              />
            )}
          />
        </section>

        <aside>
          <h2 className="mb-4 text-lg font-bold">Recent comments</h2>
          {comments.length === 0 ? (
            <p className="rounded-xl border border-dashed border-stone-300 bg-white px-4 py-6 text-sm text-stone-500">
              You have not commented yet.
            </p>
          ) : (
            <div className="space-y-3">
              {comments.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm"
                >
                  <p className="line-clamp-3 text-sm text-stone-700">
                    {item.body}
                  </p>
                  <p className="mt-2 text-xs text-stone-500">
                    on {item.postTitle} · {formatDateTime(item.createdAt)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
