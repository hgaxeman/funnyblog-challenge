import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ betterAuth: vi.fn(), drizzleAdapter: vi.fn(), admin: vi.fn(), sendEmailLink: vi.fn(), createAuthClient: vi.fn(), neon: vi.fn(), drizzle: vi.fn() }));
vi.mock("better-auth", () => ({ betterAuth: m.betterAuth }));
vi.mock("better-auth/adapters/drizzle", () => ({ drizzleAdapter: m.drizzleAdapter }));
vi.mock("better-auth/plugins/admin", () => ({ admin: m.admin }));
vi.mock("@/lib/email", () => ({ sendEmailLink: m.sendEmailLink }));
vi.mock("@/lib/db", () => ({ db: { connection: "test" } }));
vi.mock("better-auth/react", () => ({ createAuthClient: m.createAuthClient }));

describe("auth setup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.drizzleAdapter.mockReturnValue({ database: "adapter" });
    m.admin.mockReturnValue({ admin: true });
    m.createAuthClient.mockReturnValue({ signIn: "signin", signUp: "signup", signOut: "signout", useSession: "session", requestPasswordReset: "request", resetPassword: "reset", sendVerificationEmail: "verify", changePassword: "change", updateUser: "update" });
    m.betterAuth.mockImplementation((config) => config);
  });

  it("configures database rate limits and sends scoped reset and verification emails", async () => {
    await import("@/lib/auth");
    const options = m.betterAuth.mock.calls[0][0];
    expect(m.drizzleAdapter).toHaveBeenCalledWith(expect.any(Object), expect.objectContaining({ provider: "pg" }));
    expect(options.rateLimit).toMatchObject({ enabled: true, storage: "database" });
    expect(options.emailAndPassword.requireEmailVerification).toBe(false);
    expect(options.emailVerification.sendOnSignUp).toBe(false);
    await options.emailAndPassword.sendResetPassword({ user: { email: "writer@example.com" }, url: "https://example.com/reset" });
    expect(m.sendEmailLink).toHaveBeenCalledWith(expect.objectContaining({ to: "writer@example.com", link: "https://example.com/reset" }));
    await options.emailVerification.sendVerificationEmail({ user: { email: "writer@example.com" }, url: "https://example.com/verify" });
    expect(m.sendEmailLink).toHaveBeenLastCalledWith(expect.objectContaining({ subject: "Verify your FunnyBlog email" }));
  });

  it("exposes the client authentication operations", async () => {
    const client = await import("@/lib/auth-client");
    expect(m.createAuthClient).toHaveBeenCalledWith();
    expect(client.signIn).toBe("signin");
    expect(client.changePassword).toBe("change");
  });
});
