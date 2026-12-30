import { beforeEach, describe, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";

const { selectLimit, updateWhere } = vi.hoisted(() => ({
  selectLimit: vi.fn(),
  updateWhere: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/authz", () => ({
  requireAdminUser: vi.fn(async () => ({ id: "admin", role: "admin" })),
  requireUser: vi.fn(),
  getCurrentUser: vi.fn(),
}));
vi.mock("@/lib/db", () => ({
  db: {
    select: () => ({ from: () => ({ where: () => ({ limit: selectLimit }) }) }),
    update: () => ({ set: () => ({ where: updateWhere }) }),
  },
}));

import { approvePost } from "@/lib/actions/posts";
import { postReviewFingerprint } from "@/lib/post-review";

const reviewed = {
  id: 12,
  slug: "pending-post",
  title: "Reviewed title",
  content: "Reviewed body",
  coverImageUrl: null,
  categoryId: 1,
  status: "pending" as const,
  updatedAt: new Date("2026-12-24T10:00:00.000Z"),
};

describe("admin post approval", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updateWhere.mockResolvedValue(undefined);
  });

  it("refuses approval when the author changed the reviewed content", async () => {
    selectLimit.mockResolvedValue([{ ...reviewed, content: "Unreviewed body" }]);

    await approvePost(12, postReviewFingerprint(reviewed));

    expect(updateWhere).not.toHaveBeenCalled();
  });

  it("also conditions the update on the reviewed fields to close the race", async () => {
    selectLimit.mockResolvedValue([reviewed]);

    await approvePost(12, postReviewFingerprint(reviewed));

    const where = updateWhere.mock.calls[0]?.[0] as SQL;
    const query = new PgDialect().sqlToQuery(where);
    expect(query.sql).toContain("status");
    expect(query.sql).toContain("slug");
    expect(query.sql).toContain("title");
    expect(query.sql).toContain("content");
    expect(query.sql).toContain("category_id");
    expect(query.sql).toContain("cover_image_url");
    expect(query.sql).not.toContain("updated_at");
    expect(query.params).toContain("pending");
    expect(query.params).toContain(reviewed.title);
    expect(query.params).toContain(reviewed.content);
  });
});
