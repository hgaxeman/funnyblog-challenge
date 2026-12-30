// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { PublicShell, SingleBodyClass } from "@/components/public/PublicShell";

const mocks = vi.hoisted(() => ({ session: vi.fn(), signOut: vi.fn(), push: vi.fn(), refresh: vi.fn() }));
vi.mock("@/lib/auth-client", () => ({ useSession: mocks.session, signOut: mocks.signOut }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }) }));

describe("public shell", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.session.mockReturnValue({ data: null });
    mocks.signOut.mockResolvedValue(undefined);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: [{ slug: "story", title: "Story", excerpt: "Summary" }] }) }));
  });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); document.body.className = ""; });

  it("fetches menu posts, opens and closes the menu, and searches with encoded input", async () => {
    render(<PublicShell><main>Page body</main></PublicShell>);
    expect(screen.getByText("Page body")).toBeTruthy();
    expect(await screen.findByText("Story")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/posts?perPage=4", expect.objectContaining({ signal: expect.any(AbortSignal) }));
    fireEvent.click(screen.getByText("Menu"));
    expect(document.body.classList.contains("is-menu-visible")).toBe(true);
    const menu = document.querySelector("#menu")!;
    expect(menu.getAttribute("aria-hidden")).toBe("false");
    fireEvent.change(menu.querySelector('input[name="query"]')!, { target: { value: "  cats & dogs  " } });
    fireEvent.submit(menu.querySelector("form")!);
    expect(mocks.push).toHaveBeenCalledWith("/?q=cats%20%26%20dogs");
    expect(document.body.classList.contains("is-menu-visible")).toBe(false);
  });

  it("handles empty results, header search, and menu toggling", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    render(<PublicShell>Home</PublicShell>);
    expect(await screen.findByText("Latest posts")).toBeTruthy();
    fireEvent.click(screen.getByText("Search", { selector: "a" }));
    const header = document.querySelector('#search input[name="query"]') as HTMLInputElement;
    expect(document.activeElement).toBe(header);
    fireEvent.submit(document.querySelector("#search")!);
    expect(mocks.push).toHaveBeenCalledWith("/");
    fireEvent.click(screen.getByText("Menu"));
    expect(document.querySelector("#menu")?.getAttribute("aria-hidden")).toBe("false");
    fireEvent.click(screen.getByText("Menu"));
    await waitFor(() => expect(document.querySelector("#menu")?.getAttribute("aria-hidden")).toBe("true"));
  });

  it("shows the signed-in admin navigation and signs out", async () => {
    mocks.session.mockReturnValue({ data: { user: { name: "Admin", role: "admin" } } });
    render(<PublicShell>Home</PublicShell>);
    expect(screen.getAllByText("Admin").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByText("Menu"));
    fireEvent.click(screen.getByRole("button", { name: "Log Out" }));
    await waitFor(() => expect(mocks.signOut).toHaveBeenCalled());
    expect(mocks.push).toHaveBeenCalledWith("/");
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("cleans up body classes and tolerates a failed menu request", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const { unmount } = render(<><SingleBodyClass /><PublicShell>Home</PublicShell></>);
    expect(document.body.classList.contains("single")).toBe(true);
    await waitFor(() => expect(screen.getByText("Latest posts")).toBeTruthy());
    unmount();
    expect(document.body.className).toBe("");
  });

  it("closes the menu when selecting a fetched post or guest auth link", async () => {
    render(<PublicShell>Home</PublicShell>);
    expect(await screen.findByText("Story")).toBeTruthy();
    fireEvent.click(screen.getByText("Menu"));
    fireEvent.click(screen.getByText("Story"));
    expect(document.querySelector("#menu")?.getAttribute("aria-hidden")).toBe("true");
    fireEvent.click(screen.getByText("Menu"));
    fireEvent.click(screen.getByRole("link", { name: "Log In" }));
    expect(document.querySelector("#menu")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("closes search on a second click and account links on selection", async () => {
    mocks.session.mockReturnValue({ data: { user: { name: "Admin", role: "admin" } } });
    render(<PublicShell>Home</PublicShell>);
    fireEvent.click(screen.getByText("Search", { selector: "a" }));
    expect(document.querySelector("#search")?.className).toBe("visible");
    fireEvent.click(screen.getByText("Search", { selector: "a" }));
    expect(document.querySelector("#search")?.className).toBe("");
    fireEvent.click(screen.getByText("Menu"));
    const menu = document.querySelector("#menu")!;
    fireEvent.click(menu.querySelector('a[href="/dashboard"]')!);
    expect(menu.getAttribute("aria-hidden")).toBe("true");
    fireEvent.click(screen.getByText("Menu"));
    fireEvent.click(menu.querySelector('a[href="/admin"]')!);
    expect(menu.getAttribute("aria-hidden")).toBe("true");
  });

  it("closes the guest registration menu link and the header search on blur", () => {
    render(<PublicShell>Home</PublicShell>);
    fireEvent.click(screen.getByText("Menu"));
    fireEvent.click(document.querySelector('#menu a[href="/register"]')!);
    expect(document.querySelector("#menu")?.getAttribute("aria-hidden")).toBe("true");
    fireEvent.click(screen.getByText("Search", { selector: "a" }));
    fireEvent.blur(document.querySelector('#search input[name="query"]')!);
  });

  it("renders a nonadmin account and omits the portal during server rendering", () => {
    mocks.session.mockReturnValue({ data: { user: { name: "Writer", role: "user" } } });
    const html = renderToStaticMarkup(<PublicShell>Home</PublicShell>);
    expect(html).toContain("Dashboard");
    expect(html).not.toContain('id="menu"');
  });

  it("clears the preload class and closes blurred search after their timers", () => {
    const timeout = vi.spyOn(window, "setTimeout");
    render(<PublicShell>Home</PublicShell>);
    const preload = timeout.mock.calls.find(([, delay]) => delay === 100)?.[0];
    expect(preload).toBeTypeOf("function");
    act(() => (preload as () => void)());
    expect(document.body.classList.contains("is-preload")).toBe(false);
    fireEvent.click(screen.getByText("Search", { selector: "a" }));
    fireEvent.blur(document.querySelector('#search input[name="query"]')!);
    const blur = timeout.mock.calls.filter(([, delay]) => delay === 100).at(-1)?.[0];
    expect(blur).toBeTypeOf("function");
    act(() => (blur as () => void)());
    expect(document.querySelector("#search")?.className).toBe("");
    timeout.mockRestore();
  });
});
