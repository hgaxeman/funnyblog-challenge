// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PreferencesForm } from "@/components/app/PreferencesForm";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

describe("preferences form", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows saved values and updates both preferences", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    render(<PreferencesForm initialPreferences={{ theme: "sepia", density: "compact" }} />);
    expect((screen.getByLabelText("Theme") as HTMLSelectElement).value).toBe("sepia");
    expect((screen.getByLabelText("Density") as HTMLSelectElement).value).toBe("compact");

    fireEvent.change(screen.getByLabelText("Theme"), { target: { value: "night" } });
    fireEvent.change(screen.getByLabelText("Density"), { target: { value: "comfortable" } });
    fireEvent.click(screen.getByRole("button", { name: "Save preferences" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: '{"theme":"night","density":"comfortable"}',
    }));
    expect(await screen.findByRole("status")).toHaveProperty("textContent", "Preferences saved.");
    expect(refresh).toHaveBeenCalled();
  });

  it("shows the API error and leaves the page in place", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: "Invalid theme" }) }));
    render(<PreferencesForm initialPreferences={{ theme: "stone", density: "comfortable" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Save preferences" }));
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Invalid theme");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("shows a fallback error when the server response is unreadable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, json: async () => { throw new Error("Bad response"); } }));
    render(<PreferencesForm initialPreferences={{ theme: "stone", density: "comfortable" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Save preferences" }));
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Could not save preferences.");
  });

  it("shows a network failure", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Network unavailable")));
    render(<PreferencesForm initialPreferences={{ theme: "stone", density: "comfortable" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Save preferences" }));
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Network unavailable");
  });

  it("handles a network failure without an error object", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(null));
    render(<PreferencesForm initialPreferences={{ theme: "stone", density: "comfortable" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Save preferences" }));
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Could not save preferences.");
  });
});
