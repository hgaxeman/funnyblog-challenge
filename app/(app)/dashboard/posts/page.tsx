import Link from "next/link";
import { PageHeader } from "@/components/app/AppShell";
import { DashboardPostActions } from "@/components/app/PostActions";
import { PostList } from "@/components/app/PostList";
import { requireUser } from "@/lib/authz";
import { listPostsForDashboard } from "@/lib/queries";

// Auth-gated: the session check must resolve before this page can render.
export const instant = false;

export default async function MyPostsPage() {
  const user = await requireUser("/dashboard/posts");
  const posts = await listPostsForDashboard(user.id);

  return (
    <>
      <PageHeader
        title="My posts"
        description="Drafts are private. Submitted posts wait for admin approval before they go public."
      >
        <Link
          href="/dashboard/posts/new"
          className="rounded-lg bg-stone-900 px-4 py-2.5 font-semibold text-white shadow-sm transition hover:bg-stone-700"
        >
          New post
        </Link>
      </PageHeader>

      <PostList
        posts={posts}
        emptyMessage="No posts yet. Create your first draft."
        actions={(post) => (
          <DashboardPostActions
            post={post}
            viewerIsAdmin={user.role === "admin"}
          />
        )}
      />
    </>
  );
}
