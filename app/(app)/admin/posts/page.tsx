import Link from "next/link";
import { PageHeader } from "@/components/app/AppShell";
import { AdminPostActions } from "@/components/app/PostActions";
import { PostList } from "@/components/app/PostList";
import { requireAdminUser } from "@/lib/authz";
import { listAllPosts } from "@/lib/queries";
import type { PostStatus } from "@/lib/db/schema";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const tabs: { value: string; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "published", label: "Published" },
  { value: "draft", label: "Drafts" },
  { value: "rejected", label: "Rejected" },
];

async function AdminPostsContent({ searchParams }: { searchParams: SearchParams }) {
  await requireAdminUser("/admin/posts");
  const params = await searchParams;
  const rawStatus = typeof params.status === "string" ? params.status : "all";
  const status = tabs.some((tab) => tab.value === rawStatus)
    ? rawStatus
    : "all";

  const posts = await listAllPosts(
    status === "all" ? undefined : (status as PostStatus),
  );

  return (
    <>
      <PageHeader
        title="Posts"
        description="Publish, reject, unpublish or edit any post on the site."
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <Link
            key={tab.value}
            href={tab.value === "all" ? "/admin/posts" : `/admin/posts?status=${tab.value}`}
            className={
              tab.value === status
                ? "rounded-full bg-stone-900 px-4 py-1.5 text-sm font-semibold text-white"
                : "rounded-full border border-stone-300 bg-white px-4 py-1.5 text-sm font-semibold text-stone-700 transition hover:bg-stone-100"
            }
          >
            {tab.label}
          </Link>
        ))}
      </div>

      <PostList
        posts={posts}
        showAuthor
        emptyMessage="No posts in this view."
        actions={(post) => <AdminPostActions post={post} />}
      />
    </>
  );
}

// Auth-gated: the session/role check must resolve before this page can render.
export const instant = false;

export default function AdminPostsPage({ searchParams }: { searchParams: SearchParams }) {
  return <AdminPostsContent searchParams={searchParams} />;
}
