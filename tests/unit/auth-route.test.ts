import { describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  toNextJsHandler: vi.fn(),
}));
vi.mock("better-auth/next-js", () => ({ toNextJsHandler: m.toNextJsHandler }));
vi.mock("@/lib/auth", () => ({ auth: { handler: "auth-handler" } }));

describe("auth route", () => {
  it("wires both HTTP methods to the auth handler and blocks the admin plugin", async () => {
    const get = vi.fn(async () => Response.json({ session: true }));
    const post = vi.fn(async () => Response.json({ status: true }));
    m.toNextJsHandler.mockReturnValue({ GET: get, POST: post });
    const route = await import("@/app/api/auth/[...all]/route");
    expect(m.toNextJsHandler).toHaveBeenCalledWith("auth-handler");

    const sessionRequest = new Request("http://localhost/api/auth/get-session");
    await route.GET(sessionRequest);
    expect(get).toHaveBeenCalledWith(sessionRequest);

    const blockedGet = await route.GET(
      new Request("http://localhost/api/auth/admin/list-users"),
    );
    expect(blockedGet.status).toBe(404);
    expect(get).toHaveBeenCalledTimes(1);

    const signInRequest = new Request("http://localhost/api/auth/sign-in/email", {
      method: "POST",
    });
    await route.POST(signInRequest);
    expect(post).toHaveBeenCalledWith(signInRequest);

    for (const path of [
      "set-role",
      "ban-user",
      "unban-user",
      "update-user",
      "create-user",
      "impersonate-user",
    ]) {
      const blocked = await route.POST(
        new Request(`http://localhost/api/auth/admin/${path}`, { method: "POST" }),
      );
      expect(blocked.status).toBe(404);
    }
    expect(post).toHaveBeenCalledTimes(1);

    const profileRequest = new Request("http://localhost/api/auth/update-user", {
      method: "POST",
      body: JSON.stringify({ name: "Reader" }),
    });
    await route.POST(profileRequest);
    expect(post).toHaveBeenCalledWith(profileRequest);
    expect(post).toHaveBeenCalledTimes(2);
  });
});
