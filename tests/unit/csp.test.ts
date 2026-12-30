import { describe, expect, it } from "vitest";
import nextConfig from "@/next.config";

describe("Content Security Policy", () => {
  it("sets a security policy on HTML routes", async () => {
    const rules = await nextConfig.headers?.();
    const htmlRule = rules?.find((rule) => rule.source === "/(.*)");
    const policy = htmlRule?.headers.find(
      (header) => header.key.toLowerCase() === "content-security-policy",
    )?.value;

    expect(policy).toContain("default-src 'self'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("base-uri 'self'");
  });
});
