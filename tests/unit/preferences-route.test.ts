import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  getSession: vi.fn(),
  limit: vi.fn(),
  set: vi.fn(),
  setWhere: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: m.getSession } } }));
vi.mock("@/lib/db", () => ({
  db: {
    select: () => ({ from: () => ({ where: () => ({ limit: m.limit }) }) }),
    update: () => ({ set: (...args: unknown[]) => { m.set(...args); return { where: m.setWhere }; } }),
  },
}));
vi.mock("@/lib/db/schema", () => ({ user: { id: "user-id", preferences: "preferences-col" } }));
vi.mock("drizzle-orm", () => ({ eq: vi.fn(() => "user-match") }));

import { GET, PUT } from "@/app/api/preferences/route";

function putRequest(body: string) {
  return new Request("http://localhost/api/preferences", { method: "PUT", body });
}

describe("preferences route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.getSession.mockResolvedValue({ user: { id: "reader" } });
    m.limit.mockResolvedValue([{ preferences: null }]);
    m.setWhere.mockResolvedValue(undefined);
  });

  it("requires a session to read or write", async () => {
    m.getSession.mockResolvedValue(null);
    expect((await GET(new Request("http://localhost/api/preferences"))).status).toBe(401);
    expect((await PUT(putRequest('{"theme":"night"}'))).status).toBe(401);
  });

  it("returns resolved preferences for the signed-in reader", async () => {
    m.limit.mockResolvedValue([{ preferences: '{"theme":"sepia"}' }]);
    const res = await GET(new Request("http://localhost/api/preferences"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: { theme: "sepia", density: "comfortable" } });
  });

  it("falls back to defaults when the reader has no stored document", async () => {
    m.limit.mockResolvedValue([]);
    const res = await GET(new Request("http://localhost/api/preferences"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: { theme: "stone", density: "comfortable" } });
  });

  it("rejects malformed, non-object and invalid documents", async () => {
    expect((await PUT(putRequest("{not json"))).status).toBe(400);
    expect((await PUT(putRequest("[1,2]"))).status).toBe(400);
    expect((await PUT(putRequest('{"theme":"rainbow"}'))).status).toBe(400);
    expect(m.set).not.toHaveBeenCalled();
  });

  it("persists the raw settings document and echoes the resolved value", async () => {
    const raw = '{"theme":"night","density":"compact"}';
    const res = await PUT(putRequest(raw));
    expect(res.status).toBe(200);
    expect(m.set).toHaveBeenCalledWith({ preferences: raw });
    expect(await res.json()).toEqual({ data: { theme: "night", density: "compact" } });
  });
});
