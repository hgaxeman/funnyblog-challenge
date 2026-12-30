import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ responses: [] as unknown[][] }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  db: {
    select: () => {
      const query: Record<string, unknown> = {};
      for (const name of ["from", "innerJoin", "leftJoin", "where", "orderBy", "limit", "offset", "groupBy"]) {
        query[name] = () => query;
      }
      query.then = (resolve: (value: unknown) => void) => resolve(mocks.responses.shift() ?? []);
      return query;
    },
  },
}));

import {
  getAdminStats,
  getDashboardStats,
  getPostById,
  getPublishedPostBySlug,
  getPublishedPosts,
  getRecentPublishedPosts,
  listAllPosts,
  listCategories,
  listComments,
  listPostsForDashboard,
  listUsers,
} from "@/lib/queries";

const date = new Date("2026-12-24T10:00:00.000Z");
const row = {
  id: 7,
  slug: "sample",
  title: "Sample post",
  content: "## Hello\n\nBody text",
  coverImageUrl: null,
  status: "published",
  publishedAt: date,
  createdAt: date,
  updatedAt: date,
  categoryId: 1,
  categoryName: "General",
  categorySlug: "general",
  authorId: "writer",
  authorName: "Writer",
  authorEmail: "writer@example.com",
};

describe("post queries and safe projections", () => {
  beforeEach(() => { mocks.responses.length = 0; });

  it("returns an empty published feed with stable pagination", async () => {
    mocks.responses.push([], [{ value: 0 }]);
    const feed = await getPublishedPosts({ page: 2, perPage: 5 });
    expect(feed).toMatchObject({ posts: [], page: 2, total: 0, totalPages: 1, query: "" });
  });

  it("projects published posts with counts, excerpt and author avatar", async () => {
    mocks.responses.push([row], [{ value: 6 }], [{ postId: 7, value: 2 }], [{ postId: 7, value: 3 }]);
    const feed = await getPublishedPosts({ page: 1, perPage: 2, query: "  Hello  " });
    expect(feed.totalPages).toBe(3);
    expect(feed.query).toBe("Hello");
    expect(feed.posts[0]).toMatchObject({
      slug: "sample", excerpt: "Hello Body text", likeCount: 2, commentCount: 3,
      category: { name: "General", slug: "general" }, author: { name: "Writer" },
    });
    expect(feed.posts[0]?.author.avatarUrl).toContain("gravatar.com/avatar/");
  });

  it("returns recent public posts and hides an unknown slug", async () => {
    mocks.responses.push([row], [], []);
    expect((await getRecentPublishedPosts(3))[0]?.slug).toBe("sample");
    mocks.responses.push([]);
    expect(await getPublishedPostBySlug("private")).toBeNull();
  });

  it("returns published detail with comments and viewer like", async () => {
    mocks.responses.push(
      [row],
      [{ postId: 7, value: 1 }],
      [{ postId: 7, value: 1 }],
      [{ id: 4, body: "Nice", createdAt: date, updatedAt: date, authorId: "reader", authorName: "Reader", authorEmail: "reader@example.com", postId: 7, postTitle: "Sample post", postSlug: "sample", postStatus: "published" }],
      [{ id: 5 }],
    );
    const detail = await getPublishedPostBySlug("sample", "reader");
    expect(detail?.likedByViewer).toBe(true);
    expect(detail?.post.content).toContain("Body text");
    expect(detail?.comments[0]).toMatchObject({ body: "Nice", author: { name: "Reader" } });
  });

  it("loads private post detail only through the internal lookup", async () => {
    mocks.responses.push([]);
    expect(await getPostById(999)).toBeNull();
    mocks.responses.push([row], [], [], [{ rejectionReason: "Revise", slugLocked: true }]);
    expect(await getPostById(7)).toMatchObject({
      id: 7, rejectionReason: "Revise", slugLocked: true, categoryName: "General",
    });
  });

  it("lists dashboard and admin posts with per-post counts", async () => {
    mocks.responses.push([row], [], []);
    expect((await listPostsForDashboard("writer"))[0]).toMatchObject({
      authorId: "writer", slugLocked: true, likeCount: 0,
    });
    mocks.responses.push([row], [], []);
    expect((await listAllPosts("published"))[0]).toMatchObject({
      status: "published", authorName: "Writer",
    });
  });

  it("lists categories, users, and comments for moderation", async () => {
    mocks.responses.push([{ id: 1, name: "General", slug: "general", postCount: 2 }]);
    expect(await listCategories()).toHaveLength(1);
    mocks.responses.push([{ id: "writer", email: "writer@example.com" }]);
    expect(await listUsers()).toHaveLength(1);
    mocks.responses.push([{ id: 4, body: "Nice", createdAt: date, updatedAt: date, authorId: "writer", authorName: "Writer", authorEmail: "writer@example.com", postId: 7, postTitle: "Sample post", postSlug: "sample", postStatus: "published" }]);
    expect((await listComments({ authorId: "writer", limit: 5 }))[0]).toMatchObject({
      body: "Nice", author: { name: "Writer" }, postSlug: "sample",
    });
  });

  it("computes per-user and admin dashboard statistics", async () => {
    mocks.responses.push([{ status: "draft", value: 2 }, { status: "pending", value: 1 }], [{ value: 3 }]);
    expect(await getDashboardStats("writer")).toEqual({ draft: 2, pending: 1, published: 0, rejected: 0, comments: 3 });
    mocks.responses.push([{ status: "published", value: 4 }], [{ value: 5 }], [{ value: 6 }]);
    expect(await getAdminStats()).toEqual({ draft: 0, pending: 0, published: 4, rejected: 0, users: 5, comments: 6 });
  });

  it("uses feed defaults and handles absent aggregate count rows", async () => {
    mocks.responses.push([], []);
    expect(await getPublishedPosts({})).toMatchObject({ page: 1, perPage: 5, total: 0, query: "" });
    mocks.responses.push([], []);
    expect(await getPublishedPosts({ page: -2, query: "  " })).toMatchObject({ page: 1, query: "" });
  });

  it("returns unliked public detail and defaults for optional private fields", async () => {
    mocks.responses.push([row], [], [], []);
    expect((await getPublishedPostBySlug("sample"))?.likedByViewer).toBe(false);
    mocks.responses.push([row], [], [], []);
    expect(await getPostById(7)).toMatchObject({ rejectionReason: null, slugLocked: false });
  });

  it("lists all posts without a status filter and applies comment defaults", async () => {
    mocks.responses.push([row], [], []);
    expect((await listAllPosts())[0]?.slug).toBe("sample");
    mocks.responses.push([]);
    expect(await listComments({})).toEqual([]);
  });

  it("treats missing statistics as zero", async () => {
    mocks.responses.push([], []);
    expect(await getDashboardStats("writer")).toMatchObject({ comments: 0, draft: 0 });
    mocks.responses.push([], [], []);
    expect(await getAdminStats()).toMatchObject({ users: 0, comments: 0 });
  });
});
