import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  requireUser: vi.fn(),
  revalidatePath: vi.fn(),
  selectResults: [] as unknown[][],
  insertValues: vi.fn(),
  deleteWhere: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("next/navigation", () => ({ redirect: vi.fn(() => { throw new Error("redirect"); }) }));
vi.mock("@/lib/authz", () => ({
  getCurrentUser: mocks.getCurrentUser,
  requireUser: mocks.requireUser,
}));
vi.mock("@/lib/db", () => {
  const where = () => {
    const result = mocks.selectResults.shift() ?? [];
    return Object.assign(Promise.resolve(result), { limit: async () => result });
  };
  return {
    db: {
      select: () => ({
        from: () => ({ where, innerJoin: () => ({ where }) }),
      }),
      insert: () => ({ values: mocks.insertValues }),
      delete: () => ({ where: mocks.deleteWhere }),
    },
  };
});

import { createComment, deleteComment, toggleLike } from "@/lib/actions/interactions";

function commentForm(body: string) {
  const data = new FormData();
  data.set("body", body);
  return data;
}

describe("post interactions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.selectResults.length = 0;
    mocks.getCurrentUser.mockResolvedValue({ id: "writer", role: "user" });
    mocks.requireUser.mockResolvedValue({ id: "writer", role: "user" });
    mocks.insertValues.mockResolvedValue(undefined);
    mocks.deleteWhere.mockResolvedValue(undefined);
  });

  it("requires a session and a published post for likes", async () => {
    mocks.getCurrentUser.mockResolvedValueOnce(null);
    await expect(toggleLike(1)).rejects.toThrow("Sign in");
    mocks.selectResults.push([{ id: 1, status: "pending" }]);
    await expect(toggleLike(1)).rejects.toThrow("Post not found");
  });

  it("adds and removes only the viewer's like", async () => {
    mocks.selectResults.push(
      [{ id: 1, status: "published" }], [], [{ value: 1 }],
      [{ id: 1, status: "published" }], [{ id: 7 }], [{ value: 0 }],
    );
    expect(await toggleLike(1)).toEqual({ liked: true, count: 1 });
    expect(mocks.insertValues).toHaveBeenCalledWith({ postId: 1, userId: "writer" });
    expect(await toggleLike(1)).toEqual({ liked: false, count: 0 });
    expect(mocks.deleteWhere).toHaveBeenCalledOnce();
  });

  it("validates comment text and post publication", async () => {
    expect(await createComment("post", undefined, commentForm(" "))).toHaveProperty("error");
    expect(await createComment("post", undefined, commentForm("x".repeat(1001)))).toHaveProperty("error");
    mocks.selectResults.push([{ id: 1, status: "draft" }]);
    expect(await createComment("post", undefined, commentForm("Hello"))).toHaveProperty("error");
    expect(mocks.insertValues).not.toHaveBeenCalled();
  });

  it("stores a valid comment on a published post", async () => {
    mocks.selectResults.push([{ id: 1, status: "published" }]);
    expect(await createComment("post", undefined, commentForm("  Hello  "))).toEqual({});
    expect(mocks.insertValues).toHaveBeenCalledWith({
      postId: 1, authorId: "writer", body: "Hello",
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/posts/post");
  });

  it("does not delete another writer's comment", async () => {
    mocks.selectResults.push([{ id: 3, authorId: "other", postSlug: "post" }]);
    await deleteComment(3);
    expect(mocks.deleteWhere).not.toHaveBeenCalled();
  });

  it("allows an author or admin to delete a comment", async () => {
    mocks.selectResults.push([{ id: 3, authorId: "writer", postSlug: "post" }]);
    await deleteComment(3);
    expect(mocks.deleteWhere).toHaveBeenCalledOnce();
    mocks.getCurrentUser.mockResolvedValueOnce({ id: "admin", role: "admin" });
    mocks.selectResults.push([{ id: 4, authorId: "other", postSlug: "post" }]);
    await deleteComment(4);
    expect(mocks.deleteWhere).toHaveBeenCalledTimes(2);
  });

  it("returns zero likes if the count query has no row", async () => {
    mocks.selectResults.push([{ id: 1, status: "published" }], [], []);
    expect(await toggleLike(1)).toEqual({ liked: true, count: 0 });
  });

  it("rejects a comment with no body or a removed target post", async () => {
    expect(await createComment("post", undefined, new FormData())).toEqual({ error: "Write a comment first." });
    mocks.selectResults.push([]);
    expect(await createComment("post", undefined, commentForm("Hello"))).toEqual({ error: "This post is not available for comments." });
  });

  it("redirects unauthenticated comment deletion and ignores removed comments", async () => {
    mocks.getCurrentUser.mockResolvedValueOnce(null);
    await expect(deleteComment(3)).rejects.toThrow("redirect");
    mocks.selectResults.push([]);
    await deleteComment(3);
    expect(mocks.deleteWhere).not.toHaveBeenCalled();
  });
});
