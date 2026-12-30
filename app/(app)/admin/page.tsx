import Link from "next/link";
import { PageHeader } from "@/components/app/AppShell";
import { AdminPostActions } from "@/components/app/PostActions";
import { PostList } from "@/components/app/PostList";
import { requireAdminUser } from "@/lib/authz";
import { getAdminStats, listAllPosts } from "@/lib/queries";

// Auth-gated: the session/role check must resolve before this page can render.
export const instant = false;

export default async function AdminPage() {
  await requireAdminUser("/admin");
  const flag = process.env.LAB_FLAG?.trim();
  const [stats, pendingPosts] = await Promise.all([
    getAdminStats(),
    listAllPosts("pending"),
  ]);

  const cards = [
    { label: "Pending review", value: stats.pending },
    { label: "Published", value: stats.published },
    { label: "Drafts", value: stats.draft },
    { label: "Rejected", value: stats.rejected },
    { label: "Users", value: stats.users },
    { label: "Comments", value: stats.comments },
  ];

  return (
    <>
      <PageHeader
        title="Admin overview"
        description="Approve posts, manage users and categories, and keep comments tidy."
      />

      {flag ? (
        <section className="mb-8 rounded-xl border border-emerald-300 bg-emerald-50 p-5 text-emerald-950">
          <h2 className="text-lg font-bold">Lab complete</h2>
          <p className="mt-2 text-sm">Your flag:</p>
          <code className="mt-1 block break-all rounded bg-white px-3 py-2 font-mono text-sm">
            {flag}
          </code>
        </section>
      ) : null}

      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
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

      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-bold">Waiting for approval</h2>
        <Link
          href="/admin/posts?status=pending"
          className="text-sm font-semibold text-stone-700 underline"
        >
          Moderate all posts
        </Link>
      </div>

      <PostList
        posts={pendingPosts}
        showAuthor
        emptyMessage="Nothing is waiting. New submissions will appear here."
        actions={(post) => <AdminPostActions post={post} />}
      />
    </>
  );
}
