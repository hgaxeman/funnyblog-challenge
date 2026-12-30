import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ neon: vi.fn(), query: vi.fn() }));
vi.mock("@neondatabase/serverless", () => ({ neon: mocks.neon }));

const tableNames = [
  "account", "category", "comment", "post", "post_like", "rate_limit",
  "session", "upload_quota", "user", "verification",
];

describe("lab reset execution", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.stubEnv("LAB_RESET_CONFIRMATION", "RESET_LAB_DATA");
    vi.stubEnv("LAB_DATABASE_URL", "postgresql://lab:password@localhost:5432/funnyblog_lab");
    vi.stubEnv("DATABASE_URL", "postgresql://lab:password@localhost:5432/funnyblog_lab");
    vi.stubEnv("ADMIN_EMAIL", "admin@example.test");
    vi.stubEnv("ADMIN_PASSWORD", "password123");
    vi.stubEnv("BETTER_AUTH_SECRET", "local-test-secret");
    vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
    mocks.neon.mockReturnValue(mocks.query);
    vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("clears the known application tables in one statement", async () => {
    mocks.query.mockResolvedValueOnce(tableNames.map((tablename) => ({ tablename }))).mockResolvedValueOnce([]);
    await import("@/scripts/reset-lab.mts");
    expect(mocks.query).toHaveBeenCalledTimes(2);
    const statement = (mocks.query.mock.calls[1][0] as TemplateStringsArray).join("");
    expect(statement).toContain("TRUNCATE TABLE");
    expect(statement).toContain("RESTART IDENTITY");
    for (const table of tableNames) expect(statement).toContain(`"${table}"`);
  });

  it("stops when the database contains an unexpected table", async () => {
    mocks.query.mockResolvedValueOnce([...tableNames, "other"].map((tablename) => ({ tablename })));
    await expect(import("@/scripts/reset-lab.mts")).rejects.toThrow("reset aborted");
    expect(mocks.query).toHaveBeenCalledTimes(1);
  });
});
