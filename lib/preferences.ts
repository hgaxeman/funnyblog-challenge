import { z } from "zod";
import { deepMerge } from "./object-merge";

export interface ViewerPreferences {
  theme: string;
  density: string;
}

export const DEFAULT_PREFERENCES: ViewerPreferences = {
  theme: "stone",
  density: "comfortable",
};

export const preferencesSchema = z
  .object({
    theme: z.enum(["stone", "night", "sepia"]).optional(),
    density: z.enum(["comfortable", "compact"]).optional(),
  })
  .passthrough();

export function resolveViewerSettings(raw: string | null | undefined): {
  preferences: ViewerPreferences;
  defaults: Record<string, unknown>;
} {
  const defaults: Record<string, unknown> = { ...DEFAULT_PREFERENCES };
  const settings = Object.create(defaults) as Record<string, unknown>;

  if (raw) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      deepMerge(settings, parsed as Record<string, unknown>);
    }
  }

  return { preferences: toPreferences(settings), defaults };
}

export function resolveViewerPreferences(raw: string | null | undefined): ViewerPreferences {
  return resolveViewerSettings(raw).preferences;
}

function toPreferences(settings: Record<string, unknown>): ViewerPreferences {
  return {
    theme:
      typeof settings.theme === "string"
        ? settings.theme
        : DEFAULT_PREFERENCES.theme,
    density:
      typeof settings.density === "string"
        ? settings.density
        : DEFAULT_PREFERENCES.density,
  };
}
