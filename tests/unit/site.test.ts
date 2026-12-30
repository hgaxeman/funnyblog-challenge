import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  formatDate,
  formatDateTime,
  gravatarUrl,
} from "@/lib/site";

describe("site constants", () => {
  it("exports FunnyBlog branding", () => {
    expect(SITE_NAME).toBe("FunnyBlog");
    expect(SITE_DESCRIPTION).toContain("FunnyBlog");
  });
});

describe("gravatarUrl", () => {
  it("normalizes email case and whitespace before sha256 hashing", () => {
    const expectedHash = createHash("sha256")
      .update("alice@example.com")
      .digest("hex");
    expect(gravatarUrl("  ALICE@Example.COM  ", 128)).toBe(
      `https://www.gravatar.com/avatar/${expectedHash}?s=128&d=identicon`,
    );
  });

  it("defaults size to 80", () => {
    expect(gravatarUrl("bob@example.com")).toContain("?s=80&d=identicon");
  });
});

describe("formatDate and formatDateTime", () => {
  const sample = new Date("2026-12-23T14:30:00.000Z");

  it("returns empty string for null or undefined", () => {
    expect(formatDate(null)).toBe("");
    expect(formatDate(undefined)).toBe("");
    expect(formatDateTime(null)).toBe("");
    expect(formatDateTime(undefined)).toBe("");
  });

  it("formats a valid Date into a readable string", () => {
    expect(formatDate(sample)).toContain("2026");
    expect(formatDate(sample)).toContain("December");
    expect(formatDateTime(sample)).toContain("2026");
    expect(formatDateTime(sample)).toContain("Dec");
  });
});
