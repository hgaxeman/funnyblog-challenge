import { describe, expect, it, vi } from "vitest";

vi.mock("better-auth", () => ({ betterAuth: vi.fn(() => ({})) }));
vi.mock("better-auth/adapters/drizzle", () => ({ drizzleAdapter: vi.fn(() => ({})) }));
vi.mock("better-auth/plugins/admin", () => ({ admin: vi.fn(() => ({})) }));
vi.mock("@/lib/db", () => ({ db: {} }));

import { betterAuth } from "better-auth";

describe("authentication rate limiting", () => {
  it("uses shared database storage across serverless instances", async () => {
    vi.resetModules();
    const { auth } = await import("@/lib/auth");
    expect(auth).toBeDefined();
    const options = vi.mocked(betterAuth).mock.calls[0]?.[0] as {
      rateLimit?: { storage?: string };
    };
    expect(betterAuth).toHaveBeenCalledOnce();
    expect(options?.rateLimit?.storage).toBe("database");
  });
});
