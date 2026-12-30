// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  ForgotPasswordForm,
  LoginForm,
  RegisterForm,
  ResetPasswordForm,
} from "@/components/auth/AuthForms";

const mocks = vi.hoisted(() => ({
  signIn: vi.fn(),
  signUp: vi.fn(),
  requestPasswordReset: vi.fn(),
  resetPassword: vi.fn(),
  replace: vi.fn(),
  push: vi.fn(),
  useSession: vi.fn(() => ({ data: null })),
}));

vi.mock("@/lib/auth-client", () => ({
  signIn: { email: mocks.signIn },
  signUp: { email: mocks.signUp },
  requestPasswordReset: mocks.requestPasswordReset,
  resetPassword: mocks.resetPassword,
  useSession: mocks.useSession,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace, push: mocks.push }),
}));

function fillEmailPassword(email = "writer@example.com", password = "password123") {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
}

describe("auth forms", () => {
  afterEach(cleanup);
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.signIn.mockResolvedValue({ error: null });
    mocks.signUp.mockResolvedValue({ error: null });
    mocks.requestPasswordReset.mockResolvedValue({ error: null });
    mocks.resetPassword.mockResolvedValue({ error: null });
  });

  it("submits login credentials and shows a server error", async () => {
    mocks.signIn.mockResolvedValue({ error: { message: "Wrong password" } });
    render(<LoginForm callbackURL="/dashboard/posts" />);
    fillEmailPassword();
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => expect(mocks.signIn).toHaveBeenCalledWith({
      email: "writer@example.com",
      password: "password123",
      callbackURL: "/dashboard/posts",
    }));
    expect((await screen.findByRole("alert")).textContent).toContain("Wrong password");
  });

  it("registers and opens the dashboard without email verification", async () => {
    render(<RegisterForm />);
    fireEvent.change(screen.getByLabelText("Display name"), { target: { value: "Writer" } });
    fillEmailPassword();
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/dashboard"));
    expect(screen.queryByText("Check your inbox")).toBeNull();
  });

  it("shows the generic password reset confirmation", async () => {
    render(<ForgotPasswordForm />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "writer@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));
    expect(await screen.findByText(/If an account exists/)).toBeTruthy();
    expect(mocks.requestPasswordReset).toHaveBeenCalledWith({
      email: "writer@example.com", redirectTo: "/reset-password",
    });
  });

  it("requires a reset token and matching passwords", async () => {
    const { rerender } = render(<ResetPasswordForm />);
    expect(screen.getByText(/missing its token/)).toBeTruthy();
    rerender(<ResetPasswordForm token="test-token" />);
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "password123" } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "different123" } });
    fireEvent.click(screen.getByRole("button", { name: "Reset password" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Passwords do not match");
    expect(mocks.resetPassword).not.toHaveBeenCalled();
  });

  it("submits a valid password reset token", async () => {
    const timeout = vi.spyOn(window, "setTimeout");
    render(<ResetPasswordForm token="test-token" />);
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "password123" } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "password123" } });
    fireEvent.click(screen.getByRole("button", { name: "Reset password" }));
    expect(await screen.findByText(/Password updated/)).toBeTruthy();
    expect(mocks.resetPassword).toHaveBeenCalledWith({
      token: "test-token", newPassword: "password123",
    });
    const redirect = timeout.mock.calls.find(([, delay]) => delay === 1200)?.[0];
    expect(redirect).toBeTypeOf("function");
    (redirect as () => void)();
    expect(mocks.push).toHaveBeenCalledWith("/login");
    timeout.mockRestore();
  });

  it("redirects an already signed-in visitor from auth forms", () => {
    mocks.useSession.mockReturnValue({ data: { user: { id: "writer" } } } as never);
    render(<LoginForm callbackURL="/dashboard" />);
    expect(mocks.replace).toHaveBeenCalledWith("/dashboard");
    mocks.useSession.mockReturnValue({ data: null });
  });

  it("shows a fallback login error when the server provides no message", async () => {
    mocks.signIn.mockResolvedValue({ error: {} });
    render(<LoginForm callbackURL="/dashboard" />);
    fillEmailPassword();
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Could not sign in");
  });

  it("keeps the registration form open after a failed signup", async () => {
    mocks.signUp.mockResolvedValue({ error: { message: "Email unavailable" } });
    render(<RegisterForm />);
    fireEvent.change(screen.getByLabelText("Display name"), { target: { value: "Writer" } });
    fillEmailPassword();
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Email unavailable");
    expect(mocks.replace).not.toHaveBeenCalledWith("/dashboard");
  });

  it("reports reset email and password reset failures", async () => {
    mocks.requestPasswordReset.mockResolvedValue({ error: { message: "Unavailable" } });
    const { rerender } = render(<ForgotPasswordForm />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "writer@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Unavailable");
    rerender(<ResetPasswordForm token="test-token" />);
    mocks.resetPassword.mockResolvedValue({ error: { message: "Expired" } });
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "password123" } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "password123" } });
    fireEvent.click(screen.getByRole("button", { name: "Reset password" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Expired");
  });

  it("uses clear fallback errors when auth responses omit messages", async () => {
    mocks.signUp.mockResolvedValue({ error: {} });
    render(<RegisterForm />);
    fireEvent.change(screen.getByLabelText("Display name"), { target: { value: "Writer" } });
    fillEmailPassword();
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Could not create your account.");
    cleanup();

    mocks.requestPasswordReset.mockResolvedValue({ error: {} });
    render(<ForgotPasswordForm />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "writer@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Could not send the reset email.");
    cleanup();

    mocks.resetPassword.mockResolvedValue({ error: {} });
    render(<ResetPasswordForm token="token" />);
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "password123" } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "password123" } });
    fireEvent.click(screen.getByRole("button", { name: "Reset password" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Could not reset your password.");
  });

  it("handles missing fields in tampered authentication forms without sending nulls", async () => {
    const login = render(<LoginForm callbackURL="/dashboard" />);
    login.container.querySelectorAll("input").forEach((input) => input.remove());
    fireEvent.submit(login.container.querySelector("form")!);
    await waitFor(() => expect(mocks.signIn).toHaveBeenCalledWith({ email: "", password: "", callbackURL: "/dashboard" }));
    cleanup();

    const register = render(<RegisterForm />);
    register.container.querySelectorAll("input").forEach((input) => input.remove());
    fireEvent.submit(register.container.querySelector("form")!);
    await waitFor(() => expect(mocks.signUp).toHaveBeenCalledWith({ name: "", email: "", password: "", callbackURL: "/" }));
    cleanup();

    const forgot = render(<ForgotPasswordForm />);
    forgot.container.querySelector("input")!.remove();
    fireEvent.submit(forgot.container.querySelector("form")!);
    await waitFor(() => expect(mocks.requestPasswordReset).toHaveBeenCalledWith({ email: "", redirectTo: "/reset-password" }));
    cleanup();

    const reset = render(<ResetPasswordForm token="token" />);
    reset.container.querySelectorAll("input").forEach((input) => input.remove());
    fireEvent.submit(reset.container.querySelector("form")!);
    await waitFor(() => expect(mocks.resetPassword).toHaveBeenCalledWith({ token: "token", newPassword: "" }));
  });

  it("keeps the login form available after a successful API response", async () => {
    render(<LoginForm callbackURL="/dashboard" />);
    fillEmailPassword();
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(mocks.signIn).toHaveBeenCalled());
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
