import { describe, expect, it } from "vitest";
import { deepMerge } from "@/lib/object-merge";

describe("deepMerge", () => {
  it("merges nested objects in place without clobbering siblings", () => {
    const target = { a: { x: 1 }, keep: true };
    const result = deepMerge(target, { a: { y: 2 }, b: 3 });
    expect(result).toBe(target);
    expect(result).toEqual({ a: { x: 1, y: 2 }, keep: true, b: 3 });
  });

  it("replaces a non-object slot before descending into it", () => {
    const result = deepMerge({ a: 1 }, { a: { y: 2 } });
    expect(result).toEqual({ a: { y: 2 } });
  });

  it("assigns primitives and arrays by value", () => {
    const result = deepMerge({ list: { nested: true } }, { list: [1, 2], flag: false });
    expect(result).toEqual({ list: [1, 2], flag: false });
  });
});
