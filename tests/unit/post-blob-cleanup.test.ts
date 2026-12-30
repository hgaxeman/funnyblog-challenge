import { beforeEach, describe, expect, it, vi } from "vitest";

const { deleteBlob, deleteRow, selectLimit } = vi.hoisted(() => ({
  deleteBlob: vi.fn(),
  deleteRow: vi.fn(),
  selectLimit: vi.fn(),
}));

vi.mock("@vercel/blob", () => ({ del: deleteBlob }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/authz", () => ({
  getCurrentUser: vi.fn(async () => ({ id: "author", role: "user" })),
  requireUser: vi.fn(),
  requireAdminUser: vi.fn(),
}));
vi.mock("@/lib/db", () => ({
  db: {
    select: () => ({ from: () => ({ where: () => ({ limit: selectLimit }) }) }),
    delete: () => ({ where: deleteRow }),
  },
}));

import { deletePost } from "@/lib/actions/posts";

describe("post Blob cleanup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    selectLimit.mockResolvedValue([{
      id: 1,
      authorId: "author",
      slug: "my-post",
      coverImageUrl: "https://store.public.blob.vercel-storage.com/victim.png",
    }]);
    deleteRow.mockResolvedValue(undefined);
  });

  it("does not delete a Blob URL supplied by a post author", async () => {
    await deletePost(1);

    expect(deleteRow).toHaveBeenCalledOnce();
    expect(deleteBlob).not.toHaveBeenCalled();
  });
});
