import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ feed: vi.fn(), detail: vi.fn() }));
vi.mock("@/lib/queries", () => ({ getPublishedPosts: mocks.feed, getPublishedPostBySlug: mocks.detail }));
import { GET as list } from "@/app/api/posts/route";
import { GET as detail } from "@/app/api/posts/[slug]/route";

const post = {
  id: 1, slug: "hello", title: "Hello", excerpt: "Summary", content: "Body", coverImageUrl: null,
  createdAt: new Date("2026-01-01T00:00:00Z"), updatedAt: new Date("2026-01-02T00:00:00Z"), publishedAt: null,
  category: { id: 1, slug: "general", name: "General" }, author: { id: "u", name: "Writer", avatarUrl: "/avatar" }, likeCount: 2, commentCount: 3,
};

describe("public post API", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects invalid pages before querying", async () => {
    const response = await list(new Request("http://localhost/api/posts?page=0"));
    expect(response.status).toBe(400);
    expect(mocks.feed).not.toHaveBeenCalled();
  });

  it("clamps page size and serializes published posts", async () => {
    mocks.feed.mockResolvedValue({ posts: [post], page: 2, perPage: 20, total: 22, totalPages: 2 });
    const response = await list(new Request("http://localhost/api/posts?page=2&perPage=999&q=hello"));
    expect(mocks.feed).toHaveBeenCalledWith({ page: 2, perPage: 20, query: "hello" });
    const payload = await response.json();
    expect(payload.data[0]).toMatchObject({ slug: "hello", publishedAt: null, createdAt: post.createdAt.toISOString() });
    expect(payload.pagination.totalPages).toBe(2);
  });

  it("uses defaults for absent or nonnumeric page size", async () => {
    mocks.feed.mockResolvedValue({ posts: [], page: 1, perPage: 5, total: 0, totalPages: 0 });
    await list(new Request("http://localhost/api/posts?perPage=xyz"));
    expect(mocks.feed).toHaveBeenCalledWith({ page: 1, perPage: 5, query: "" });
    await list(new Request("http://localhost/api/posts"));
    expect(mocks.feed).toHaveBeenLastCalledWith({ page: 1, perPage: 5, query: "" });
  });

  it("returns 404 for unpublished or missing post details", async () => {
    mocks.detail.mockResolvedValue(null);
    expect((await detail(new Request("http://localhost/api/posts/missing"), { params: Promise.resolve({ slug: "missing" }) })).status).toBe(404);
  });

  it("serializes published detail and comments", async () => {
    mocks.detail.mockResolvedValue({ post: { ...post, publishedAt: new Date("2026-01-03T00:00:00Z") }, comments: [{ id: 5, body: "Nice", createdAt: new Date("2026-01-04T00:00:00Z"), author: post.author }] });
    const response = await detail(new Request("http://localhost/api/posts/hello"), { params: Promise.resolve({ slug: "hello" }) });
    const payload = await response.json();
    expect(mocks.detail).toHaveBeenCalledWith("hello");
    expect(payload.data).toMatchObject({ slug: "hello", commentCount: 1, publishedAt: "2026-01-03T00:00:00.000Z" });
    expect(payload.data.comments[0].createdAt).toBe("2026-01-04T00:00:00.000Z");
  });

  it("serializes a detail without a publication timestamp", async () => {
    mocks.detail.mockResolvedValue({ post, comments: [] });
    const response = await detail(new Request("http://localhost/api/posts/hello"), { params: Promise.resolve({ slug: "hello" }) });
    expect((await response.json()).data.publishedAt).toBeNull();
  });
});
