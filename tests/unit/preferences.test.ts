import { describe, expect, it } from "vitest";
import {
  DEFAULT_PREFERENCES,
  preferencesSchema,
  resolveViewerPreferences,
} from "@/lib/preferences";

describe("resolveViewerPreferences", () => {
  it("returns defaults when nothing is stored", () => {
    expect(resolveViewerPreferences(null)).toEqual(DEFAULT_PREFERENCES);
    expect(resolveViewerPreferences(undefined)).toEqual(DEFAULT_PREFERENCES);
  });

  it("returns defaults for malformed or non-object documents", () => {
    expect(resolveViewerPreferences("{not json")).toEqual(DEFAULT_PREFERENCES);
    expect(resolveViewerPreferences("[1,2]")).toEqual(DEFAULT_PREFERENCES);
    expect(resolveViewerPreferences("42")).toEqual(DEFAULT_PREFERENCES);
  });

  it("layers stored string fields over the defaults", () => {
    expect(resolveViewerPreferences('{"theme":"night"}')).toEqual({
      theme: "night",
      density: "comfortable",
    });
  });

  it("falls back to defaults when a known field is not a string", () => {
    expect(resolveViewerPreferences('{"theme":5,"density":{}}')).toEqual(DEFAULT_PREFERENCES);
  });
});

describe("preferencesSchema", () => {
  it("rejects unknown enum values for known fields", () => {
    expect(preferencesSchema.safeParse({ theme: "rainbow" }).success).toBe(false);
  });
});
