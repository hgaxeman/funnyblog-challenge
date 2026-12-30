import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  redirect: vi.fn((to: string) => {
    throw new Error(`redirect:${to}`);
  }),
  limit: vi.fn(),
  select: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ cookie: "session=test" }) }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: mocks.getSession } } }));
vi.mock("@/lib/db", () => ({
  db: {
    select: () => ({ from: () => ({ where: () => ({ limit: mocks.limit }) }) }),
  },
}));
vi.mock("@/lib/db/schema", () => ({ user: { id: "user-id", preferences: "preferences-col" } }));
vi.mock("drizzle-orm", () => ({ eq: vi.fn(() => "user-match") }));

import { getCurrentUser, requireAdminUser, requireUser } from "@/lib/authz";

describe("session authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.limit.mockResolvedValue([{ preferences: null }]);
  });

  it("returns null for an absent session and redirects guests to login with an encoded destination", async () => {
    mocks.getSession.mockResolvedValue(null);
    expect(await getCurrentUser()).toBeNull();
    await expect(requireUser("/dashboard/posts?draft=1")).rejects.toThrow(
      "redirect:/login?next=%2Fdashboard%2Fposts%3Fdraft%3D1",
    );
    expect(mocks.getSession).toHaveBeenCalledWith({ headers: expect.any(Headers) });
  });

  it("normalizes optional fields and resolves default preferences for signed-in users", async () => {
    mocks.getSession.mockResolvedValue({
      user: { id: "u1", name: "Reader", email: "a@b.test", emailVerified: true, createdAt: "2026-01-01" },
    });
    const user = await requireUser();
    expect(user).toMatchObject({
      id: "u1",
      role: "user",
      banned: false,
      image: null,
      canAccessAdmin: false,
      preferences: { theme: "stone", density: "comfortable" },
    });
    expect(user.createdAt).toEqual(new Date("2026-01-01"));
  });

  it("reflects a stored theme and tolerates a preferences lookup failure", async () => {
    mocks.getSession.mockResolvedValue({
      user: { id: "u1", name: "Reader", email: "a@b.test", emailVerified: true, image: "avatar", createdAt: new Date("2026-01-01") },
    });
    mocks.limit.mockResolvedValueOnce([{ preferences: '{"theme":"night"}' }]);
    expect((await getCurrentUser())?.preferences.theme).toBe("night");

    mocks.limit.mockRejectedValueOnce(new Error("db down"));
    const resilient = await getCurrentUser();
    expect(resilient?.preferences.theme).toBe("stone");
    expect(resilient?.image).toBe("avatar");
  });

  it("denies nonadmins and permits admins", async () => {
    const base = { id: "u1", name: "Admin", email: "a@b.test", emailVerified: true, banned: false, image: "avatar", createdAt: new Date("2026-01-01") };
    mocks.getSession.mockResolvedValue({ user: { ...base, role: "user" } });
    await expect(requireAdminUser()).rejects.toThrow("redirect:/dashboard");

    mocks.getSession.mockResolvedValue({ user: { ...base, role: "admin" } });
    const admin = await requireAdminUser();
    expect(admin.role).toBe("admin");
    expect(admin.canAccessAdmin).toBe(true);
  });

  it("provides a creation date for a session with a missing timestamp and no stored row", async () => {
    mocks.getSession.mockResolvedValue({
      user: { id: "old", name: "Old", email: "old@example.com", emailVerified: false },
    });
    mocks.limit.mockResolvedValueOnce([]);
    expect((await getCurrentUser())?.createdAt).toBeInstanceOf(Date);
  });
});
