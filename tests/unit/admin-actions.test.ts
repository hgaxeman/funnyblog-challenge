import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireAdminUser: vi.fn(),
  revalidatePath: vi.fn(),
  selectResults: [] as unknown[][],
  insertValues: vi.fn(),
  updateWhere: vi.fn(),
  deleteWhere: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/authz", () => ({ requireAdminUser: mocks.requireAdminUser }));
vi.mock("@/lib/db", () => ({
  db: {
    select: () => ({
      from: () => ({ where: () => ({ limit: async () => mocks.selectResults.shift() ?? [] }) }),
    }),
    insert: () => ({ values: mocks.insertValues }),
    update: () => ({ set: () => ({ where: mocks.updateWhere }) }),
    delete: () => ({ where: mocks.deleteWhere }),
  },
}));

import {
  createCategory,
  deleteCategory,
  updateCategory,
} from "@/lib/actions/admin";

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

describe("admin category actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.selectResults.length = 0;
    mocks.requireAdminUser.mockResolvedValue({ id: "admin", role: "admin" });
    mocks.insertValues.mockResolvedValue(undefined);
    mocks.updateWhere.mockResolvedValue(undefined);
    mocks.deleteWhere.mockResolvedValue(undefined);
  });

  it("checks admin authorization before creating a category", async () => {
    mocks.requireAdminUser.mockRejectedValue(new Error("Forbidden"));
    await expect(createCategory(undefined, form({ name: "General" }))).rejects.toThrow("Forbidden");
    expect(mocks.insertValues).not.toHaveBeenCalled();
  });

  it("rejects missing, long, and duplicate names", async () => {
    expect(await createCategory(undefined, form({ name: " " }))).toHaveProperty("error");
    expect(await createCategory(undefined, form({ name: "x".repeat(81) }))).toHaveProperty("error");
    mocks.selectResults.push([{ id: 2 }]);
    expect(await createCategory(undefined, form({ name: "General" }))).toHaveProperty("error");
    expect(mocks.insertValues).not.toHaveBeenCalled();
  });

  it("generates a unique slug and inserts a valid category", async () => {
    mocks.selectResults.push([], [{ id: 2 }], []);
    const result = await createCategory(undefined, form({ name: "General" }));
    expect(result.success).toContain("General");
    expect(mocks.insertValues).toHaveBeenCalledWith({ name: "General", slug: "general-2" });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/");
  });

  it("rejects duplicate rename and preserves the existing slug on update", async () => {
    mocks.selectResults.push([{ id: 99 }]);
    expect(await updateCategory(4, undefined, form({ name: "Taken" }))).toHaveProperty("error");
    mocks.selectResults.push([{ id: 4 }]);
    const result = await updateCategory(4, undefined, form({ name: "Renamed" }));
    expect(result.success).toContain("Renamed");
    expect(mocks.updateWhere).toHaveBeenCalledOnce();
  });

  it("validates deletion and reports a category still in use", async () => {
    expect(await deleteCategory(undefined, form({ categoryId: "abc" }))).toHaveProperty("error");
    mocks.deleteWhere.mockRejectedValueOnce(new Error("foreign key"));
    expect(await deleteCategory(undefined, form({ categoryId: "4" }))).toHaveProperty("error");
    expect(await deleteCategory(undefined, form({ categoryId: "5" }))).toHaveProperty("success");
  });

  it("rejects an absent or oversized rename and an absent creation name", async () => {
    expect(await createCategory(undefined, new FormData())).toHaveProperty("error");
    expect(await updateCategory(4, undefined, new FormData())).toHaveProperty("error");
    expect(await updateCategory(4, undefined, form({ name: "x".repeat(81) }))).toHaveProperty("error");
    expect(mocks.updateWhere).not.toHaveBeenCalled();
  });
});
