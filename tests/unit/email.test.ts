import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sendMock = vi.fn();

vi.mock("resend", () => ({
  Resend: class MockResend {
    emails = { send: sendMock };
  },
}));

import { sendEmailLink } from "@/lib/email";

describe("sendEmailLink", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    sendMock.mockReset();
    process.env = { ...originalEnv };
    delete process.env.RESEND_API_KEY;
    delete process.env.EMAIL_FROM;
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("logs the link in non-production when RESEND_API_KEY is missing", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});

    await sendEmailLink({
      to: "user@example.com",
      subject: "Verify",
      heading: "Verify your email",
      intro: "Click below",
      link: "http://localhost:3000/verify?token=abc",
      buttonLabel: "Verify",
    });

    expect(infoSpy).toHaveBeenCalledOnce();
    expect(infoSpy.mock.calls[0]?.[0]).toContain("user@example.com");
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("throws in production when RESEND_API_KEY is missing", async () => {
    vi.stubEnv("NODE_ENV", "production");

    await expect(
      sendEmailLink({
        to: "user@example.com",
        subject: "Verify",
        heading: "Verify",
        intro: "Intro",
        link: "https://example.com/verify",
        buttonLabel: "Verify",
      }),
    ).rejects.toThrow("RESEND_API_KEY is not configured");
  });

  it("sends an HTML-escaped email through Resend when configured", async () => {
    process.env.RESEND_API_KEY = "re_test_key";
    process.env.EMAIL_FROM = "FunnyBlog <noreply@example.com>";
    sendMock.mockResolvedValueOnce({ data: { id: "email_1" }, error: null });

    await sendEmailLink({
      to: "user@example.com",
      subject: "Reset",
      heading: "Reset <script>",
      intro: "Use & enjoy",
      link: "https://example.com/reset?a=1&b=2",
      buttonLabel: "Reset",
    });

    expect(sendMock).toHaveBeenCalledOnce();
    const payload = sendMock.mock.calls[0]?.[0];
    expect(payload.from).toBe("FunnyBlog <noreply@example.com>");
    expect(payload.to).toBe("user@example.com");
    expect(payload.html).toContain("Reset &lt;script&gt;");
    expect(payload.html).toContain("Use &amp; enjoy");
    expect(payload.html).not.toContain("<script>");
  });

  it("throws when Resend returns an error", async () => {
    process.env.RESEND_API_KEY = "re_test_key";
    sendMock.mockResolvedValueOnce({
      data: null,
      error: { message: "Invalid sender" },
    });

    await expect(
      sendEmailLink({
        to: "user@example.com",
        subject: "Reset",
        heading: "Reset",
        intro: "Intro",
        link: "https://example.com/reset",
        buttonLabel: "Reset",
      }),
    ).rejects.toThrow("Failed to send email: Invalid sender");
  });
});
