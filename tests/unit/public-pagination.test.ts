import { describe, expect, it, vi } from "vitest";

const { getPublishedPosts } = vi.hoisted(() => ({ getPublishedPosts: vi.fn() }));
vi.mock("@/lib/queries", () => ({ getPublishedPosts }));

import { GET } from "@/app/api/posts/route";
import { parsePublicPage } from "@/lib/public-pagination";

describe("public pagination", () => {
  it("rejects an extreme API page before querying the database", async () => {
    getPublishedPosts.mockResolvedValue({
      posts: [], page: 999999999999999999999, perPage: 5, total: 0, totalPages: 1,
    });
    const response = await GET(
      new Request("http://localhost:3000/api/posts?page=999999999999999999999"),
    );

    expect(response.status).toBe(400);
    expect(getPublishedPosts).not.toHaveBeenCalled();
  });

  it("bounds page values used by the home feed", () => {
    expect(parsePublicPage("999999999999999999999")).toBeNull();
    expect(parsePublicPage("1000")).toBe(1000);
    expect(parsePublicPage("1001")).toBeNull();
    expect(parsePublicPage("1garbage")).toBeNull();
  });

});
