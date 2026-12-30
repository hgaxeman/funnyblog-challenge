import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ returning: vi.fn(), onConflictDoUpdate: vi.fn(), values: vi.fn(), insert: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: { insert: mocks.insert } }));
import { reserveUploadSlot } from "@/lib/upload-quota";

describe("atomic daily upload reservation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.insert.mockReturnValue({ values: mocks.values });
    mocks.values.mockReturnValue({ onConflictDoUpdate: mocks.onConflictDoUpdate });
    mocks.onConflictDoUpdate.mockReturnValue({ returning: mocks.returning });
  });

  it("accepts an inserted or updated quota row for the UTC day", async () => {
    mocks.returning.mockResolvedValue([{ issued: 1 }]);
    expect(await reserveUploadSlot("writer")).toBe(true);
    expect(mocks.values).toHaveBeenCalledWith({ userId: "writer", day: new Date().toISOString().slice(0, 10), issued: 1 });
    expect(mocks.onConflictDoUpdate).toHaveBeenCalledWith(expect.objectContaining({ target: expect.any(Array), setWhere: expect.any(Object) }));
  });

  it("denies a slot when the atomic update returns no row", async () => {
    mocks.returning.mockResolvedValue([]);
    expect(await reserveUploadSlot("writer")).toBe(false);
  });
});
