import { afterEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ neon: vi.fn(), drizzle: vi.fn() }));
vi.mock("@neondatabase/serverless", () => ({ neon: m.neon }));
vi.mock("drizzle-orm/neon-http", () => ({ drizzle: m.drizzle }));

describe("database connection setup", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

  it("uses the configured Neon URL", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://writer:secret@db.example:5432/funnyblog");
    m.neon.mockReturnValue("sql-client");
    m.drizzle.mockReturnValue({ query: "db" });
    const { db } = await import("@/lib/db");
    expect(m.neon).toHaveBeenCalledWith("postgresql://writer:secret@db.example:5432/funnyblog");
    expect(m.drizzle).toHaveBeenCalledWith("sql-client", expect.objectContaining({ schema: expect.any(Object) }));
    expect(db).toEqual({ query: "db" });
  });

  it("uses the placeholder URL when no database is configured", async () => {
    vi.resetModules();
    vi.stubEnv("DATABASE_URL", undefined);
    await import("@/lib/db");
    expect(m.neon).toHaveBeenCalledWith("postgresql://user:password@localhost:5432/funnyblog");
  });
});
