import { beforeEach, describe, expect, it, vi } from "vitest";
import { BlobError } from "@vercel/blob";

const { handleUpload, getSession, reserveUploadSlot } = vi.hoisted(() => ({
  handleUpload: vi.fn(),
  getSession: vi.fn(),
  reserveUploadSlot: vi.fn(),
}));

vi.mock("@vercel/blob/client", () => ({ handleUpload }));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("@/lib/upload-quota", () => ({ reserveUploadSlot }));

import { GET, POST } from "@/app/api/uploads/route";

describe("upload token quota", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getSession.mockResolvedValue({ user: { id: "writer" } });
    reserveUploadSlot.mockResolvedValue(false);
    handleUpload.mockImplementation(async ({ onBeforeGenerateToken }) => {
      await onBeforeGenerateToken();
      return { clientToken: "issued-token" };
    });
  });

  it("rejects a token request when the user's daily quota is exhausted", async () => {
    const request = new Request("http://localhost:3000/api/uploads", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        type: "blob.generate-client-token",
        payload: { pathname: "covers/a.png", clientPayload: null, multipart: false },
      }),
    });

    const response = await POST(request);

    expect(response.status).toBe(429);
    expect(reserveUploadSlot).toHaveBeenCalledWith("writer");
    expect(handleUpload).not.toHaveBeenCalled();
  });

  it("returns 400 for an invalid upload event without calling the SDK", async () => {
    const request = new Request("http://localhost:3000/api/uploads", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    });

    const response = await POST(request);

    expect(response.status).toBe(400);
    expect(handleUpload).not.toHaveBeenCalled();
  });

  it("returns 400 for malformed JSON", async () => {
    const request = new Request("http://localhost:3000/api/uploads", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{",
    });

    const response = await POST(request);

    expect(response.status).toBe(400);
    expect(handleUpload).not.toHaveBeenCalled();
  });

  it("returns 401 for a valid token request without a session", async () => {
    getSession.mockResolvedValue(null);
    const request = new Request("http://localhost:3000/api/uploads", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        type: "blob.generate-client-token",
        payload: { pathname: "covers/a.png", clientPayload: null, multipart: false },
      }),
    });

    const response = await POST(request);

    expect(response.status).toBe(401);
    expect(handleUpload).not.toHaveBeenCalled();
  });

  it("issues a constrained upload token when authenticated and under quota", async () => {
    reserveUploadSlot.mockResolvedValue(true);
    const request = new Request("http://localhost:3000/api/uploads", { method: "POST", body: JSON.stringify({ type: "blob.generate-client-token", payload: { pathname: "covers/a.png", clientPayload: null, multipart: false } }) });
    const response = await POST(request);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ clientToken: "issued-token" });
    expect(handleUpload).toHaveBeenCalledWith(expect.objectContaining({ body: expect.objectContaining({ type: "blob.generate-client-token" }) }));
  });

  it("accepts a completed upload event and rejects GET", async () => {
    handleUpload.mockResolvedValue({ ok: true });
    const request = new Request("http://localhost:3000/api/uploads", { method: "POST", body: JSON.stringify({ type: "blob.upload-completed", payload: { blob: { url: "https://blob.example/a.png" } } }) });
    expect((await POST(request)).status).toBe(200);
    expect(reserveUploadSlot).not.toHaveBeenCalled();
    expect((await GET()).status).toBe(405);
  });

  it("accepts a string client payload but rejects unknown event types", async () => {
    reserveUploadSlot.mockResolvedValue(true);
    const tokenRequest = new Request("http://localhost:3000/api/uploads", { method: "POST", body: JSON.stringify({ type: "blob.generate-client-token", payload: { pathname: "covers/a.png", clientPayload: "metadata", multipart: false } }) });
    expect((await POST(tokenRequest)).status).toBe(200);
    const unknownRequest = new Request("http://localhost:3000/api/uploads", { method: "POST", body: JSON.stringify({ type: "unknown", payload: {} }) });
    expect((await POST(unknownRequest)).status).toBe(400);
  });

  it("rejects token generation if the session expires after quota reservation", async () => {
    reserveUploadSlot.mockResolvedValue(true);
    getSession.mockResolvedValueOnce({ user: { id: "writer" } }).mockResolvedValueOnce(null);
    const request = new Request("http://localhost:3000/api/uploads", { method: "POST", body: JSON.stringify({ type: "blob.generate-client-token", payload: { pathname: "covers/a.png", clientPayload: null, multipart: false } }) });
    await expect(POST(request)).rejects.toThrow("Sign in to upload images.");
  });

  it("acknowledges an upload completion callback without an extra database write", async () => {
    handleUpload.mockImplementation(async ({ onUploadCompleted }) => {
      await onUploadCompleted({ blob: { url: "https://blob.example/a.png" } });
      return { ok: true };
    });
    const request = new Request("http://localhost:3000/api/uploads", { method: "POST", body: JSON.stringify({ type: "blob.upload-completed", payload: { blob: { url: "https://blob.example/a.png" } } }) });
    expect((await POST(request)).status).toBe(200);
    expect(reserveUploadSlot).not.toHaveBeenCalled();
  });

  it("returns a controlled error for an invalid callback signature", async () => {
    handleUpload.mockRejectedValue(new BlobError("Missing callback signature"));
    const request = new Request("http://localhost:3000/api/uploads", {
      method: "POST",
      body: JSON.stringify({ type: "blob.upload-completed", payload: { blob: { url: "https://invalid.example/a.png" } } }),
    });
    const response = await POST(request);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid upload callback." });
  });

  it("does not classify unrelated Blob errors as invalid signatures", async () => {
    handleUpload.mockRejectedValue(new BlobError("Blob service unavailable"));
    const request = new Request("http://localhost:3000/api/uploads", {
      method: "POST",
      body: JSON.stringify({ type: "blob.upload-completed", payload: { blob: { url: "https://invalid.example/a.png" } } }),
    });
    await expect(POST(request)).rejects.toThrow("Blob service unavailable");
  });
});
