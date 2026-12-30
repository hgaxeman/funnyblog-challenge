import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

const labUrl = "postgresql://lab:password@localhost:5432/funnyblog_lab";

function dryRun(overrides: Record<string, string> = {}) {
  const env = {
    PATH: process.env.PATH ?? "",
    NODE_ENV: "test" as const,
    LAB_RESET_CONFIRMATION: "RESET_LAB_DATA",
    LAB_DATABASE_URL: labUrl,
    DATABASE_URL: labUrl,
    ADMIN_EMAIL: "admin@example.test",
    ADMIN_PASSWORD: "password123",
    BETTER_AUTH_SECRET: "local-test-secret",
    BETTER_AUTH_URL: "http://localhost:3000",
    ...overrides,
  };
  return spawnSync(process.execPath, ["--import", "tsx", "scripts/reset-lab.mts", "--dry-run"], {
    cwd: process.cwd(),
    env,
    encoding: "utf8",
  });
}

describe("lab reset command", () => {
  it("validates the configuration without changing data", () => {
    const result = dryRun();
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("No data was changed");
  });

  it("rejects a missing confirmation or a mismatched database URL", () => {
    const unconfirmed = dryRun({ LAB_RESET_CONFIRMATION: "" });
    expect(unconfirmed.status).not.toBe(0);
    expect(unconfirmed.stderr).toContain("LAB_RESET_CONFIRMATION=RESET_LAB_DATA");

    const wrongTarget = dryRun({ DATABASE_URL: "postgresql://other:password@localhost:5432/other" });
    expect(wrongTarget.status).not.toBe(0);
    expect(wrongTarget.stderr).toContain("same lab database");
  });
});
