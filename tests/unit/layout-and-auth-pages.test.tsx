import { PassThrough } from "node:stream";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToPipeableStream, renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({ user: vi.fn(), admin: vi.fn() }));
vi.mock("@/lib/authz", () => ({ requireUser: m.user, requireAdminUser: m.admin }));
vi.mock("@/components/app/AppShell", () => ({ AppShell: ({ variant, children }: { variant: string; children: React.ReactNode }) => <div>{variant}: {children}</div> }));
vi.mock("@/components/public/PublicShell", () => ({ PublicShell: ({ children }: { children: React.ReactNode }) => <div>Public: {children}</div> }));
vi.mock("@/components/auth/AuthForms", () => ({ LoginForm: ({ callbackURL }: { callbackURL: string }) => <p>Login to {callbackURL}</p>, ResetPasswordForm: ({ token }: { token?: string }) => <p>Reset token {token ?? "missing"}</p>, ForgotPasswordForm: () => <p>Forgot form</p>, RegisterForm: () => <p>Register form</p> }));
import LoginPage from "@/app/(app)/(auth)/login/page";
import ResetPasswordPage from "@/app/(app)/(auth)/reset-password/page";
import ForgotPasswordPage from "@/app/(app)/(auth)/forgot-password/page";
import RegisterPage from "@/app/(app)/(auth)/register/page";
import AuthLayout from "@/app/(app)/(auth)/layout";
import DashboardLayout from "@/app/(app)/dashboard/layout";
import AdminLayout from "@/app/(app)/admin/layout";
import AppRootLayout from "@/app/(app)/layout";
import PublicRootLayout from "@/app/(public)/layout";
import PublicNotFound from "@/app/(public)/not-found";
import { rootMetadata } from "@/lib/root-metadata";

function stream(node: React.ReactNode): Promise<string> {
  return new Promise((resolve, reject) => {
    const output = new PassThrough();
    let result = "";
    output.on("data", (chunk: Buffer) => { result += chunk.toString(); });
    output.on("end", () => resolve(result.replaceAll("<!-- -->", "")));
    const renderer = renderToPipeableStream(node, { onAllReady: () => renderer.pipe(output), onError: reject });
  });
}

describe("layouts and authentication pages", () => {
  beforeEach(() => { vi.clearAllMocks(); m.user.mockResolvedValue({ id: "writer" }); m.admin.mockResolvedValue({ id: "admin" }); });

  it("keeps login redirects internal and passes reset tokens", async () => {
    expect(await stream(<LoginPage searchParams={Promise.resolve({ next: "/dashboard/posts" })} />)).toContain("Login to /dashboard/posts");
    expect(await stream(<LoginPage searchParams={Promise.resolve({ next: "https://evil.example" })} />)).toContain("Login to /dashboard");
    expect(await stream(<LoginPage searchParams={Promise.resolve({ next: ["/admin"] })} />)).toContain("Login to /dashboard");
    expect(await stream(<ResetPasswordPage searchParams={Promise.resolve({ token: "secret" })} />)).toContain("Reset token secret");
    expect(await stream(<ResetPasswordPage searchParams={Promise.resolve({})} />)).toContain("Reset token missing");
  });

  it("renders login support, registration and missing-page navigation", () => {
    expect(renderToStaticMarkup(<ForgotPasswordPage />)).toContain("Forgot form");
    expect(renderToStaticMarkup(<RegisterPage />)).toContain("Register form");
    expect(renderToStaticMarkup(<AuthLayout>Auth page</AuthLayout>)).toContain("Auth page");
    expect(renderToStaticMarkup(<PublicNotFound />)).toContain("Back to the home feed");
  });

  it("gates dashboard and admin layouts before rendering children", async () => {
    expect(await stream(<DashboardLayout>Private</DashboardLayout>)).toContain("dashboard: Private");
    expect(await stream(<AdminLayout>Moderation</AdminLayout>)).toContain("admin: Moderation");
    expect(m.user).toHaveBeenCalledWith("/dashboard");
    expect(m.admin).toHaveBeenCalledWith("/admin");
  });

  it("renders separate root layouts with shared metadata", () => {
    expect(renderToStaticMarkup(<AppRootLayout>App page</AppRootLayout>)).toContain("App page");
    expect(renderToStaticMarkup(<PublicRootLayout>Story</PublicRootLayout>)).toContain("Public: Story");
    expect(rootMetadata.title).toBeTruthy();
  });
});
