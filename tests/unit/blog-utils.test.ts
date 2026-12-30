import { describe, expect, it } from "vitest";
import {
  escapeLikePattern,
  excerptFromMarkdown,
  isSafeInternalPath,
  slugify,
} from "@/lib/blog-utils";

describe("slugify", () => {
  it("converts titles to lowercase hyphenated slugs", () => {
    expect(slugify("Hello World! This is FunnyBlog")).toBe(
      "hello-world-this-is-funnyblog",
    );
  });

  it("strips diacritics and trims leading/trailing punctuation", () => {
    expect(slugify("  Café Crème — Über Alles!  ")).toBe(
      "cafe-creme-uber-alles",
    );
  });

  it("truncates to at most 140 characters without trailing hyphens", () => {
    const long = "word ".repeat(60);
    const result = slugify(long);
    expect(result.length).toBeLessThanOrEqual(140);
    expect(result.endsWith("-")).toBe(false);
  });

  it("falls back to 'post' when input has no alphanumeric characters", () => {
    expect(slugify("   !!! ---   ")).toBe("post");
    expect(slugify("")).toBe("post");
  });
});

describe("excerptFromMarkdown", () => {
  it("strips headings, emphasis, links, images, code and HTML tags", () => {
    const md = [
      "## Heading",
      "",
      "This is **bold** and *italic* with a [link](https://example.com) and `code`.",
      "![alt text](https://example.com/img.png)",
      "> quoted text",
      "```ts",
      "const secret = 123;",
      "```",
      "<script>alert(1)</script><span>after</span>",
    ].join("\n");

    const excerpt = excerptFromMarkdown(md, 500);
    expect(excerpt).toContain("Heading");
    expect(excerpt).toContain("This is bold and italic with a link and code.");
    expect(excerpt).toContain("alt text");
    expect(excerpt).toContain("quoted text");
    expect(excerpt).not.toContain("const secret");
    expect(excerpt).not.toContain("https://example.com");
    expect(excerpt).not.toContain("<script>");
  });

  it("truncates cleanly at word boundary with an ellipsis", () => {
    const text = "alpha beta gamma delta epsilon zeta eta theta iota kappa";
    const result = excerptFromMarkdown(text, 25);
    expect(result.endsWith("…")).toBe(true);
    expect(result.length).toBeLessThanOrEqual(26);
  });

  it("truncates a long unbroken word without inventing a word boundary", () => {
    expect(excerptFromMarkdown("a".repeat(100), 50)).toBe(`${"a".repeat(50)}…`);
  });

  it("prefers a late word boundary when shortening a long excerpt", () => {
    const excerpt = excerptFromMarkdown(`${"a".repeat(45)} ${"b".repeat(20)} ending`, 60);
    expect(excerpt).toBe(`${"a".repeat(45)}…`);
  });

  it("returns the full plain text when shorter than maxLength", () => {
    expect(excerptFromMarkdown("Short **note**.", 180)).toBe("Short note.");
  });
});

describe("escapeLikePattern", () => {
  it("escapes %, _ and \\ for SQL ILIKE queries", () => {
    expect(escapeLikePattern("100% of_users\\test")).toBe(
      "100\\% of\\_users\\\\test",
    );
  });

  it("leaves ordinary text untouched", () => {
    expect(escapeLikePattern("markdown")).toBe("markdown");
  });
});

describe("isSafeInternalPath", () => {
  it("allows relative internal paths", () => {
    expect(isSafeInternalPath("/dashboard")).toBe("/dashboard");
    expect(isSafeInternalPath("/posts/welcome?x=1#comments")).toBe(
      "/posts/welcome?x=1#comments",
    );
  });

  it("rejects protocol-relative URLs, external URLs and empty values", () => {
    expect(isSafeInternalPath("//evil.com/phish")).toBe("/dashboard");
    expect(isSafeInternalPath("/\\evil.com/phish")).toBe("/dashboard");
    expect(isSafeInternalPath("/dashboard\nLocation: https://evil.com")).toBe("/dashboard");
    expect(isSafeInternalPath("https://evil.com")).toBe("/dashboard");
    expect(isSafeInternalPath("javascript:alert(1)")).toBe("/dashboard");
    expect(isSafeInternalPath("")).toBe("/dashboard");
    expect(isSafeInternalPath(null)).toBe("/dashboard");
    expect(isSafeInternalPath(undefined)).toBe("/dashboard");
  });
});
