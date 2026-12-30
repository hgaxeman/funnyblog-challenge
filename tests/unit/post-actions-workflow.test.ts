import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  requireAdminUser: vi.fn(),
  getCurrentUser: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn(() => { throw new Error("redirect"); }),
  selectResults: [] as unknown[][],
  insertValues: vi.fn(),
  updateSet: vi.fn(),
  updateWhere: vi.fn(),
  deleteWhere: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/authz", () => ({
  requireUser: mocks.requireUser,
  requireAdminUser: mocks.requireAdminUser,
  getCurrentUser: mocks.getCurrentUser,
}));
vi.mock("@/lib/db", () => ({
  db: {
    select: () => ({ from: () => ({ where: () => ({ limit: async () => mocks.selectResults.shift() ?? [] }) }) }),
    insert: () => ({ values: mocks.insertValues }),
    update: () => ({ set: (value: unknown) => {
      mocks.updateSet(value);
      return { where: mocks.updateWhere };
    } }),
    delete: () => ({ where: mocks.deleteWhere }),
  },
}));

import {
  approvePost,
  createPost,
  deletePost,
  rejectPost,
  submitPost,
  unpublishPost,
  updatePost,
} from "@/lib/actions/posts";
import { postReviewFingerprint } from "@/lib/post-review";

const author = { id: "writer", role: "user" };
const basePost = {
  id: 5,
  authorId: "writer",
  title: "A post",
  content: "Reviewed body",
  coverImageUrl: null,
  categoryId: 1,
  slug: "a-post",
  status: "draft" as const,
  slugLocked: false,
  publishedAt: null,
  rejectionReason: null,
  updatedAt: new Date("2026-12-24T10:00:00.000Z"),
};

function postForm(overrides: Record<string, string> = {}) {
  const data = new FormData();
  const values = { title: "A post", content: "Body text", categoryId: "1", coverImageUrl: "", intent: "draft", ...overrides };
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

describe("post actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.selectResults.length = 0;
    mocks.requireUser.mockResolvedValue(author);
    mocks.getCurrentUser.mockResolvedValue(author);
    mocks.requireAdminUser.mockResolvedValue({ id: "admin", role: "admin" });
    mocks.insertValues.mockResolvedValue(undefined);
    mocks.updateWhere.mockResolvedValue(undefined);
    mocks.deleteWhere.mockResolvedValue(undefined);
  });

  it("requires a user and validates post content before writing", async () => {
    mocks.requireUser.mockRejectedValueOnce(new Error("unauthorized"));
    await expect(createPost(undefined, postForm())).rejects.toThrow("unauthorized");
    expect(await createPost(undefined, postForm({ title: " " }))).toHaveProperty("error");
    mocks.selectResults.push([]);
    expect(await createPost(undefined, postForm({ categoryId: "999" }))).toHaveProperty("error");
    expect(mocks.insertValues).not.toHaveBeenCalled();
  });

  it("rejects executable and protocol-relative cover image URLs", async () => {
    for (const coverImageUrl of ["javascript:alert(1)", "data:image/svg+xml,<svg/>", "//evil.example/image.png", "/\\evil.example/image.png", "http:evil.example/image.png", "https:\\evil.example/image.png", "https://user:secret@example.com/image.png", "https://"]) {
      expect(await createPost(undefined, postForm({ coverImageUrl }))).toHaveProperty("error");
    }
    expect(mocks.insertValues).not.toHaveBeenCalled();
  });

  it("accepts local and explicit HTTPS cover image URLs", async () => {
    for (const coverImageUrl of ["/uploads/cover.png", "https://images.example.com/cover.png"]) {
      mocks.selectResults.push([{ id: 1 }], []);
      await expect(createPost(undefined, postForm({ coverImageUrl }))).rejects.toThrow("redirect");
      expect(mocks.insertValues).toHaveBeenLastCalledWith(expect.objectContaining({ coverImageUrl }));
    }
  });

  it("submits a regular writer's new post for approval with a unique slug", async () => {
    mocks.selectResults.push([{ id: 1 }], [{ id: 2 }], []);
    await expect(createPost(undefined, postForm({ intent: "published" }))).rejects.toThrow("redirect");
    expect(mocks.insertValues).toHaveBeenCalledWith(expect.objectContaining({
      slug: "a-post-2", authorId: "writer", status: "pending", slugLocked: false,
    }));
    expect(mocks.redirect).toHaveBeenCalledWith("/dashboard/posts");
  });

  it("lets an admin publish a new post immediately", async () => {
    mocks.requireUser.mockResolvedValue({ id: "admin", role: "admin" });
    mocks.selectResults.push([{ id: 1 }], []);
    await expect(createPost(undefined, postForm({ intent: "published" }))).rejects.toThrow("redirect");
    expect(mocks.insertValues).toHaveBeenCalledWith(expect.objectContaining({
      status: "published", slugLocked: true, publishedAt: expect.any(Date),
    }));
  });

  it("does not edit another author's post", async () => {
    mocks.selectResults.push([{ ...basePost, authorId: "other" }]);
    expect(await updatePost(5, undefined, postForm())).toHaveProperty("error");
    expect(mocks.updateWhere).not.toHaveBeenCalled();
  });

  it("returns a published writer's edit to pending while preserving its slug", async () => {
    mocks.selectResults.push(
      [{ ...basePost, status: "published", slugLocked: true, publishedAt: new Date() }],
      [{ id: 1 }],
    );
    await expect(updatePost(5, undefined, postForm({ title: "New title", intent: "published" }))).rejects.toThrow("redirect");
    expect(mocks.updateSet).toHaveBeenCalledWith(expect.objectContaining({
      slug: "a-post", status: "pending", publishedAt: null, slugLocked: true,
    }));
  });

  it("submits only the author's draft or rejected post", async () => {
    mocks.selectResults.push([{ ...basePost, authorId: "other" }]);
    await submitPost(5);
    expect(mocks.updateWhere).not.toHaveBeenCalled();
    mocks.selectResults.push([{ ...basePost, status: "rejected" }]);
    await submitPost(5);
    expect(mocks.updateSet).toHaveBeenCalledWith(expect.objectContaining({ status: "pending" }));
  });

  it("approves only the revision reviewed by an admin", async () => {
    const pending = { ...basePost, status: "pending" as const };
    mocks.selectResults.push([pending]);
    await approvePost(5, postReviewFingerprint(pending));
    expect(mocks.updateSet).toHaveBeenCalledWith(expect.objectContaining({
      status: "published", slugLocked: true,
    }));
  });

  it("rejects and unpublishes a post after checking admin access", async () => {
    mocks.selectResults.push([{ ...basePost, status: "pending" }]);
    const reason = new FormData();
    reason.set("reason", " Needs work ");
    await rejectPost(5, reason);
    expect(mocks.updateSet).toHaveBeenCalledWith(expect.objectContaining({
      status: "rejected", rejectionReason: "Needs work",
    }));
    mocks.selectResults.push([{ ...basePost, status: "published" }]);
    await unpublishPost(5);
    expect(mocks.updateSet).toHaveBeenCalledWith(expect.objectContaining({ status: "draft" }));
  });

  it("deletes only an owned post", async () => {
    mocks.selectResults.push([{ ...basePost, authorId: "other" }]);
    await deletePost(5);
    expect(mocks.deleteWhere).not.toHaveBeenCalled();
    mocks.selectResults.push([basePost]);
    await deletePost(5);
    expect(mocks.deleteWhere).toHaveBeenCalledOnce();
  });

  it("validates an update and its category before changing stored content", async () => {
    mocks.selectResults.push([]);
    expect(await updatePost(5, undefined, postForm())).toEqual({ error: "Post not found." });
    mocks.selectResults.push([basePost]);
    expect(await updatePost(5, undefined, postForm({ content: " " }))).toHaveProperty("error");
    mocks.selectResults.push([basePost], []);
    expect(await updatePost(5, undefined, postForm())).toEqual({ error: "Choose a valid category." });
    expect(mocks.updateWhere).not.toHaveBeenCalled();
  });

  it("changes an unlocked title to a unique slug but keeps a slug for title-only edits", async () => {
    mocks.selectResults.push([basePost], [{ id: 1 }], []);
    await expect(updatePost(5, undefined, postForm({ title: "Another post" }))).rejects.toThrow("redirect");
    expect(mocks.updateSet).toHaveBeenLastCalledWith(expect.objectContaining({ slug: "another-post" }));
    mocks.selectResults.push([basePost], [{ id: 1 }]);
    await expect(updatePost(5, undefined, postForm({ content: "Updated body" }))).rejects.toThrow("redirect");
    expect(mocks.updateSet).toHaveBeenLastCalledWith(expect.objectContaining({ slug: "a-post" }));
  });

  it("allows admins to republish while keeping the original publication date", async () => {
    mocks.requireUser.mockResolvedValue({ id: "admin", role: "admin" });
    const publishedAt = new Date("2026-01-01");
    mocks.selectResults.push([{ ...basePost, status: "published", publishedAt, authorId: "writer" }], [{ id: 1 }]);
    await expect(updatePost(5, undefined, postForm({ intent: "published" }))).rejects.toThrow("redirect");
    expect(mocks.updateSet).toHaveBeenCalledWith(expect.objectContaining({ status: "published", publishedAt, slugLocked: true }));
    expect(mocks.redirect).toHaveBeenCalledWith("/posts/a-post");
  });

  it("guards submit, approval and deletion when the post or session is absent", async () => {
    mocks.getCurrentUser.mockResolvedValueOnce(null);
    await expect(submitPost(5)).rejects.toThrow("redirect");
    mocks.selectResults.push([]);
    await submitPost(5);
    mocks.selectResults.push([{ ...basePost, status: "published" }]);
    await submitPost(5);
    mocks.selectResults.push([]);
    await approvePost(5, "fingerprint");
    mocks.selectResults.push([basePost]);
    await approvePost(5, "stale");
    mocks.getCurrentUser.mockResolvedValueOnce(null);
    await expect(deletePost(5)).rejects.toThrow("redirect");
    mocks.selectResults.push([]);
    await deletePost(5);
    expect(mocks.updateWhere).not.toHaveBeenCalled();
    expect(mocks.deleteWhere).not.toHaveBeenCalled();
  });

  it("lets admins submit drafts directly and handles missing moderation targets", async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: "admin", role: "admin" });
    mocks.selectResults.push([{ ...basePost, authorId: "other" }]);
    await submitPost(5);
    expect(mocks.updateSet).toHaveBeenLastCalledWith(expect.objectContaining({ status: "published", slugLocked: true, publishedAt: expect.any(Date) }));
    mocks.selectResults.push([]);
    await rejectPost(5, new FormData());
    mocks.selectResults.push([]);
    await unpublishPost(5);
    expect(mocks.updateWhere).toHaveBeenCalledTimes(1);
  });

  it("validates uploaded cover URLs and defaults a missing intent to a draft", async () => {
    expect(await createPost(undefined, postForm({ coverImageUrl: "not-a-url" }))).toHaveProperty("error");
    const data = postForm();
    data.delete("coverImageUrl");
    data.delete("intent");
    mocks.selectResults.push([{ id: 1 }], []);
    await expect(createPost(undefined, data)).rejects.toThrow("redirect");
    expect(mocks.insertValues).toHaveBeenCalledWith(expect.objectContaining({ status: "draft", coverImageUrl: null }));
  });

  it("uses a fresh timestamp when an admin publishes an old draft", async () => {
    mocks.requireUser.mockResolvedValue({ id: "admin", role: "admin" });
    mocks.selectResults.push([basePost], [{ id: 1 }]);
    await expect(updatePost(5, undefined, postForm({ intent: "published" }))).rejects.toThrow("redirect");
    expect(mocks.updateSet).toHaveBeenCalledWith(expect.objectContaining({ status: "published", publishedAt: expect.any(Date) }));
  });

  it("retains the published timestamp during approval and permits an empty rejection reason", async () => {
    const published = { ...basePost, status: "published" as const, publishedAt: new Date("2026-01-01") };
    mocks.selectResults.push([published]);
    await approvePost(5, postReviewFingerprint(published));
    expect(mocks.updateSet).toHaveBeenLastCalledWith(expect.objectContaining({ publishedAt: published.publishedAt }));
    mocks.selectResults.push([basePost]);
    await rejectPost(5, new FormData());
    expect(mocks.updateSet).toHaveBeenLastCalledWith(expect.objectContaining({ rejectionReason: null }));
  });

  it("accepts an update with no cover field as an empty cover", async () => {
    const data = postForm();
    data.delete("coverImageUrl");
    mocks.selectResults.push([basePost], [{ id: 1 }]);
    await expect(updatePost(5, undefined, data)).rejects.toThrow("redirect");
    expect(mocks.updateSet).toHaveBeenCalledWith(expect.objectContaining({ coverImageUrl: null }));
  });
});
