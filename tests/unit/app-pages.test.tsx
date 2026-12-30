import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { renderToPipeableStream } from "react-dom/server";
import { PassThrough } from "node:stream";

const m = vi.hoisted(() => ({ user: vi.fn(), admin: vi.fn(), categories: vi.fn(), posts: vi.fn(), allPosts: vi.fn(), comments: vi.fn(), dashboardStats: vi.fn(), adminStats: vi.fn(), users: vi.fn(), editor: vi.fn(), profile: vi.fn(), preferences: vi.fn() }));
vi.mock("@/lib/authz", () => ({ requireUser: m.user, requireAdminUser: m.admin }));
vi.mock("@/lib/queries", () => ({ listCategories: m.categories, listPostsForDashboard: m.posts, listAllPosts: m.allPosts, listComments: m.comments, getDashboardStats: m.dashboardStats, getAdminStats: m.adminStats, listUsers: m.users }));
vi.mock("@/lib/actions/posts", () => ({ createPost: vi.fn() }));
vi.mock("@/lib/actions/interactions", () => ({ deleteComment: vi.fn() }));
vi.mock("@/components/app/AppShell", () => ({ PageHeader: ({ title, children }: { title: string; children?: React.ReactNode }) => <header><h1>{title}</h1>{children}</header> }));
vi.mock("@/components/editor/PostEditor", () => ({ PostEditor: (props: unknown) => { m.editor(props); return <div>Post editor</div>; } }));
vi.mock("@/components/app/PostList", () => ({ PostList: ({ posts, emptyMessage, actions }: { posts: unknown[]; emptyMessage: string; actions: (post: unknown) => React.ReactNode }) => <div>{posts.length ? posts.map((post, index) => <div key={index}>{actions(post)}</div>) : emptyMessage}</div> }));
vi.mock("@/components/app/PostActions", () => ({ DashboardPostActions: () => <div>Dashboard actions</div>, AdminPostActions: () => <div>Admin actions</div> }));
vi.mock("@/components/app/ConfirmButton", () => ({ ConfirmButton: ({ children }: { children: React.ReactNode }) => <button>{children}</button> }));
vi.mock("@/components/app/StatusBadge", () => ({ StatusBadge: ({ status }: { status: string }) => <span>{status}</span> }));
vi.mock("@/components/admin/CategoryManager", () => ({ CategoryManager: ({ categories }: { categories: unknown[] }) => <div>{categories.length} categories</div> }));
vi.mock("@/components/admin/AdminUsers", () => ({ AdminUsers: ({ users }: { users: unknown[] }) => <div>{users.length} users</div> }));
vi.mock("@/components/app/ProfileForm", () => ({ ProfileForm: (props: unknown) => { m.profile(props); return <div>Profile form</div>; } }));
vi.mock("@/components/app/PreferencesForm", () => ({ PreferencesForm: (props: unknown) => { m.preferences(props); return <div>Preferences form</div>; } }));

import DashboardPage from "@/app/(app)/dashboard/page";
import MyPostsPage from "@/app/(app)/dashboard/posts/page";
import NewPostPage from "@/app/(app)/dashboard/posts/new/page";
import MyCommentsPage from "@/app/(app)/dashboard/comments/page";
import ProfilePage from "@/app/(app)/dashboard/profile/page";
import AdminPage from "@/app/(app)/admin/page";
import AdminCategoriesPage from "@/app/(app)/admin/categories/page";
import AdminCommentsPage from "@/app/(app)/admin/comments/page";
import AdminUsersPage from "@/app/(app)/admin/users/page";
import AdminPostsPage from "@/app/(app)/admin/posts/page";

const comment = { id: 1, body: "Good post", postStatus: "published", postSlug: "hello", postTitle: "Hello", createdAt: new Date("2026-01-01"), author: { name: "Writer", avatarUrl: "/avatar" } };
async function html(page: () => Promise<React.ReactNode>) { return renderToStaticMarkup(await page()); }
function stream(node: React.ReactNode): Promise<string> {
  return new Promise((resolve, reject) => {
    const output = new PassThrough();
    let result = "";
    output.on("data", (chunk: Buffer) => { result += chunk.toString(); });
    output.on("end", () => resolve(result));
    const renderer = renderToPipeableStream(node, { onAllReady: () => renderer.pipe(output), onError: reject });
  });
}

describe("app pages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.user.mockResolvedValue({ id: "writer", name: "Writer", role: "user", email: "writer@example.com", emailVerified: true, createdAt: new Date("2026-01-01"), preferences: { theme: "sepia", density: "compact" } });
    m.admin.mockResolvedValue({ id: "admin", email: "admin@example.com" });
    m.categories.mockResolvedValue([{ id: 1, name: "General", slug: "general", postCount: 2 }]);
    m.posts.mockResolvedValue([]);
    m.allPosts.mockResolvedValue([]);
    m.comments.mockResolvedValue([]);
    m.users.mockResolvedValue([]);
    m.dashboardStats.mockResolvedValue({ draft: 1, pending: 2, published: 3, rejected: 4, comments: 5 });
    m.adminStats.mockResolvedValue({ draft: 1, pending: 2, published: 3, rejected: 4, comments: 5, users: 6 });
  });
  afterEach(() => vi.unstubAllEnvs());

  it("shows dashboard counts and recent comments", async () => {
    expect(await html(DashboardPage)).toContain("You have not commented yet.");
    expect(m.posts).toHaveBeenCalledWith("writer");
    m.comments.mockResolvedValue([comment]);
    expect(await html(DashboardPage)).toContain("Good post");
  });

  it("shows the user's post list and profile", async () => {
    expect(await html(MyPostsPage)).toContain("No posts yet");
    expect(await html(ProfilePage)).toContain("Profile form");
    expect(await html(ProfilePage)).toContain("Preferences form");
    expect(m.profile.mock.lastCall![0]).toMatchObject({ initialName: "Writer", emailVerified: true, role: "user" });
    expect(m.preferences.mock.lastCall![0]).toEqual({ initialPreferences: { theme: "sepia", density: "compact" } });
  });

  it("requires a category before a writer can create a post", async () => {
    m.categories.mockResolvedValue([]);
    expect(await html(NewPostPage)).toContain("Ask an admin to create one");
    expect(m.editor).not.toHaveBeenCalled();
    m.user.mockResolvedValue({ id: "admin", role: "admin" });
    expect(await html(NewPostPage)).toContain("Create the first category");
  });

  it("shows writer and admin publishing intents", async () => {
    expect(await html(NewPostPage)).toContain("Post editor");
    expect(m.editor.mock.lastCall![0].intents[1].value).toBe("pending");
    m.user.mockResolvedValue({ id: "admin", role: "admin" });
    await html(NewPostPage);
    expect(m.editor.mock.lastCall![0].intents[1].value).toBe("published");
  });

  it("shows personal comments and only links to published posts", async () => {
    expect(await html(MyCommentsPage)).toContain("No comments yet");
    m.comments.mockResolvedValue([comment, { ...comment, id: 2, postStatus: "draft", postTitle: "Draft" }]);
    const content = await html(MyCommentsPage);
    expect(content).toContain('href="/posts/hello#comments"');
    expect(content).toContain("Draft");
    expect(content).toContain("Good post");
  });

  it("shows admin overview, categories, users and comments", async () => {
    expect(await html(AdminPage)).toContain("Waiting for approval");
    expect(await html(AdminCategoriesPage)).toContain("1 categories");
    expect(await html(AdminUsersPage)).toContain("0 users");
    expect(await html(AdminCommentsPage)).toContain("No comments yet");
    m.comments.mockResolvedValue([comment, { ...comment, id: 2, postStatus: "draft" }]);
    const content = await html(AdminCommentsPage);
    expect(content).toContain("Good post");
    expect(content).toContain('href="/posts/hello#comments"');
  });

  it("shows the lab flag to every admin when configured", async () => {
    vi.stubEnv("LAB_FLAG", "flag{lab-complete}");
    expect(await html(AdminPage)).toContain("flag{lab-complete}");

    m.admin.mockResolvedValue({ id: "learner", email: "learner@example.com" });
    expect(await html(AdminPage)).toContain("flag{lab-complete}");

    vi.stubEnv("LAB_FLAG", "");
    expect(await html(AdminPage)).not.toContain("flag{lab-complete}");
  });

  it("filters admin posts only by supported status tabs", async () => {
    expect(await stream(<AdminPostsPage searchParams={Promise.resolve({ status: "pending" })} />)).toContain("Pending");
    expect(m.allPosts).toHaveBeenCalledWith("pending");
    await stream(<AdminPostsPage searchParams={Promise.resolve({ status: "unexpected" })} />);
    expect(m.allPosts).toHaveBeenLastCalledWith(undefined);
  });

  it("renders action controls for populated dashboard and moderation lists", async () => {
    m.posts.mockResolvedValue([{ id: 1, status: "draft" }]);
    m.allPosts.mockResolvedValue([{ id: 2, status: "pending" }]);
    expect(await html(DashboardPage)).toContain("Dashboard actions");
    expect(await html(MyPostsPage)).toContain("Dashboard actions");
    expect(await html(AdminPage)).toContain("Admin actions");
    expect(await stream(<AdminPostsPage searchParams={Promise.resolve({})} />)).toContain("Admin actions");
  });

  it("formats populated admin user rows", async () => {
    m.users.mockResolvedValue([{ id: "reader", name: "Reader", email: "reader@example.com", emailVerified: false, role: null, banned: null, banReason: null, createdAt: new Date("2026-01-01") }]);
    expect(await html(AdminUsersPage)).toContain("1 users");
  });
});
