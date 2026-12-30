import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AppShell, PageHeader } from "@/components/app/AppShell";
import { PostList } from "@/components/app/PostList";
import { AdminPostActions, DashboardPostActions } from "@/components/app/PostActions";
import type { CurrentUser } from "@/lib/authz";
import type { PostRow } from "@/lib/queries";

vi.mock("@/components/app/SignOutButton", () => ({ SignOutButton: () => <button>Sign out</button> }));
vi.mock("@/components/app/ConfirmButton", () => ({ ConfirmButton: ({ children }: { children: React.ReactNode }) => <button>{children}</button> }));
vi.mock("@/lib/actions/posts", () => ({ approvePost: vi.fn(), deletePost: vi.fn(), rejectPost: vi.fn(), submitPost: vi.fn(), unpublishPost: vi.fn() }));

const user = { id: "writer", name: "Writer", email: "writer@example.com", role: "user", createdAt: new Date("2026-01-01"), preferences: { theme: "night", density: "compact" } } as CurrentUser;
const post = { id: 1, title: "Hello", slug: "hello", content: "A story", status: "draft", rejectionReason: null, categoryName: "General", authorName: "Writer", updatedAt: new Date("2026-01-01"), likeCount: 2, commentCount: 3, authorId: "writer" } as PostRow;
const html = (node: React.ReactNode) => renderToStaticMarkup(node);

describe("app shell and post controls", () => {
  it("renders the appropriate navigation for readers and admins", () => {
    const dashboard = html(<AppShell user={user} variant="dashboard">Content</AppShell>);
    expect(dashboard).toContain("My posts");
    expect(dashboard).toContain('data-theme="night" data-density="compact"');
    expect(html(<AppShell user={{ ...user, role: "admin" }} variant="dashboard">Content</AppShell>)).toContain('href="/admin"');
    const admin = html(<AppShell user={{ ...user, role: "admin", preferences: { theme: "sepia", density: "comfortable" } }} variant="admin">Content</AppShell>);
    expect(admin).toContain("My dashboard");
    expect(admin).toContain('data-theme="sepia" data-density="comfortable"');
    expect(html(<PageHeader title="Title" description="Description">Action</PageHeader>)).toContain("Description");
    expect(html(<PageHeader title="Title" />)).not.toContain("Description");
  });

  it("renders post list empty, populated and rejected states", () => {
    expect(html(<PostList posts={[]} actions={() => null} />)).toContain("No posts yet.");
    expect(html(<PostList posts={[post]} showAuthor actions={() => <span>Actions</span>} />)).toContain("by Writer");
    expect(html(<PostList posts={[{ ...post, status: "rejected", rejectionReason: "Needs sources" }]} actions={() => null} />)).toContain("Rejection reason: Needs sources");
  });

  it("offers author submission, admin publish and moderation actions by status", () => {
    expect(html(<DashboardPostActions post={post} />)).toContain("Submit for review");
    expect(html(<DashboardPostActions post={post} viewerIsAdmin />)).toContain("Publish now");
    expect(html(<DashboardPostActions post={{ ...post, status: "published" }} />)).toContain("View post");
    expect(html(<AdminPostActions post={{ ...post, status: "pending" }} />)).toContain("Reject post");
    expect(html(<AdminPostActions post={{ ...post, status: "published" }} />)).toContain("Unpublish");
  });
});
