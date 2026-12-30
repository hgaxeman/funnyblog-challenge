import { PassThrough } from "node:stream";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToPipeableStream } from "react-dom/server";

const m = vi.hoisted(() => ({ feed: vi.fn(), recent: vi.fn(), detail: vi.fn(), current: vi.fn(), notFound: vi.fn(() => { throw new Error("not-found"); }) }));
vi.mock("@/lib/queries", () => ({ getPublishedPosts: m.feed, getRecentPublishedPosts: m.recent, getPublishedPostBySlug: m.detail }));
vi.mock("@/lib/authz", () => ({ getCurrentUser: m.current }));
vi.mock("next/navigation", () => ({ notFound: m.notFound }));
vi.mock("@/components/public/PostCard", () => ({ PostCard: ({ post }: { post: { title: string } }) => <article>{post.title}</article> }));
vi.mock("@/components/public/Sidebar", () => ({ Sidebar: () => <aside>Sidebar</aside> }));
vi.mock("@/components/public/LikeButton", () => ({ LikeButton: () => <button>Like</button> }));
vi.mock("@/components/public/MarkdownContent", () => ({ MarkdownContent: ({ content }: { content: string }) => <p>{content}</p> }));
vi.mock("@/components/public/CommentSection", () => ({ CommentSection: () => <section>Comments</section> }));
vi.mock("@/components/public/PublicShell", () => ({ SingleBodyClass: () => null }));
import HomePage from "@/app/(public)/page";
import PostPage, { generateMetadata } from "@/app/(public)/posts/[slug]/page";

function stream(node: React.ReactNode): Promise<string> {
  return new Promise((resolve, reject) => {
    const output = new PassThrough();
    let result = "";
    output.on("data", (chunk: Buffer) => { result += chunk.toString(); });
    output.on("end", () => resolve(result));
    const renderer = renderToPipeableStream(node, { onAllReady: () => renderer.pipe(output), onError: reject });
  });
}

const post = { id: 1, title: "Hello", slug: "hello", excerpt: "Summary", content: "Body", coverImageUrl: "/cover.png", createdAt: new Date("2026-01-01"), publishedAt: new Date("2026-01-02"), category: { name: "General" }, author: { name: "Writer", avatarUrl: "/avatar" }, likeCount: 2 };

describe("public pages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.feed.mockResolvedValue({ posts: [], total: 0, totalPages: 0, page: 1 });
    m.recent.mockResolvedValue([]);
    m.detail.mockResolvedValue(null);
    m.current.mockResolvedValue(null);
  });

  it("shows the empty feed and search empty state", async () => {
    expect(await stream(<HomePage searchParams={Promise.resolve({})} />)).toContain("The first story is still being written.");
    expect(await stream(<HomePage searchParams={Promise.resolve({ q: "missing" })} />)).toContain("Try a different search term.");
    expect(m.feed).toHaveBeenCalledWith({ page: 1, perPage: 5, query: "missing" });
  });

  it("renders results and pagination with a retained search query", async () => {
    m.feed.mockResolvedValue({ posts: [post], total: 6, totalPages: 3, page: 2 });
    const content = await stream(<HomePage searchParams={Promise.resolve({ q: "cats & dogs", page: "2" })} />);
    expect(content).toContain("Results for");
    expect(content).toContain("Hello");
    expect(content).toContain("Previous Page");
    expect(content).toContain("Next Page");
    expect(content).toContain("q=cats+%26+dogs");
  });

  it("renders singular search results and disabled first-page navigation", async () => {
    m.feed.mockResolvedValue({ posts: [post], total: 1, totalPages: 2, page: 1 });
    const content = await stream(<HomePage searchParams={Promise.resolve({ q: "Hello", page: "invalid" })} />);
    expect(content).toContain("published <!-- -->post");
    expect(content).toContain("previous disabled");
    expect(content).toContain('href="/?q=Hello&amp;page=2"');
    expect(m.feed).toHaveBeenCalledWith({ page: 1, perPage: 5, query: "Hello" });
  });

  it("ignores array-valued search parameters and disables the last-page next link", async () => {
    m.feed.mockResolvedValue({ posts: [post], total: 11, totalPages: 3, page: 3 });
    const content = await stream(<HomePage searchParams={Promise.resolve({ q: ["unexpected"], page: "3" })} />);
    expect(content).toContain('href="/?page=2"');
    expect(content).toContain("next disabled");
    expect(m.feed).toHaveBeenCalledWith({ page: 3, perPage: 5, query: "" });
    await stream(<HomePage searchParams={Promise.resolve({ page: ["2"] })} />);
    expect(m.feed).toHaveBeenLastCalledWith({ page: 1, perPage: 5, query: "" });
  });

  it("links the unfiltered second page back to the root feed", async () => {
    m.feed.mockResolvedValue({ posts: [post], total: 6, totalPages: 2, page: 2 });
    expect(await stream(<HomePage searchParams={Promise.resolve({ page: "2" })} />)).toContain('href="/"');
  });

  it("builds metadata and renders published post details", async () => {
    m.detail.mockResolvedValue({ post, comments: [], likedByViewer: false });
    expect(await generateMetadata({ params: Promise.resolve({ slug: "hello" }) })).toMatchObject({ title: "Hello", description: "Summary" });
    const content = await stream(<PostPage params={Promise.resolve({ slug: "hello" })} />);
    expect(content).toContain("Body");
    expect(content).toContain("Comments");
    expect(content).toContain("/cover.png");
  });

  it("marks missing details as unavailable and includes viewer context", async () => {
    expect(await generateMetadata({ params: Promise.resolve({ slug: "missing" }) })).toMatchObject({ title: "Post not found" });
    m.current.mockResolvedValue({ id: "reader", role: "admin" });
    m.detail.mockResolvedValue({ post: { ...post, coverImageUrl: null, publishedAt: null }, comments: [], likedByViewer: true });
    const content = await stream(<PostPage params={Promise.resolve({ slug: "hello" })} />);
    expect(content).toContain("Hello");
    expect(content).not.toContain("/cover.png");
    expect(m.detail).toHaveBeenCalledWith("hello", "reader");
  });

  it("returns the not-found boundary for an unpublished post", async () => {
    m.detail.mockResolvedValue(null);
    await expect(stream(<PostPage params={Promise.resolve({ slug: "private" })} />)).rejects.toThrow("not-found");
    expect(m.notFound).toHaveBeenCalled();
  });
});
