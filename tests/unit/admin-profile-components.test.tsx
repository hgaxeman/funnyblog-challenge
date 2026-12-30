// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AdminUsers } from "@/components/admin/AdminUsers";
import { CategoryManager } from "@/components/admin/CategoryManager";
import { ProfileForm } from "@/components/app/ProfileForm";

const mocks = vi.hoisted(() => ({
  updateUser: vi.fn(), changePassword: vi.fn(), refresh: vi.fn(),
  createCategory: vi.fn(), updateCategory: vi.fn(), deleteCategory: vi.fn(),
}));
vi.mock("@/lib/auth-client", () => ({
  updateUser: mocks.updateUser,
  changePassword: mocks.changePassword,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));
vi.mock("@/lib/actions/admin", () => ({
  createCategory: mocks.createCategory, updateCategory: mocks.updateCategory, deleteCategory: mocks.deleteCategory,
}));

const person = {
  id: "reader", name: "Reader", email: "reader@example.com", emailVerified: true,
  role: "user", banned: false, banReason: null, avatarUrl: "https://example.com/avatar.png",
  createdAt: "2026-12-24",
};

describe("admin and profile components", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const name of ["updateUser", "changePassword"] as const) {
      mocks[name].mockResolvedValue({ error: null });
    }
    mocks.createCategory.mockResolvedValue({});
    mocks.updateCategory.mockResolvedValue({});
    mocks.deleteCategory.mockResolvedValue({});
  });
  afterEach(cleanup);

  it("shows users and account status without account actions", () => {
    render(<AdminUsers users={[person, { ...person, id: "admin", role: "admin", banned: true, banReason: "spam" }]} currentUserId="admin" />);
    expect(screen.getByText("Verified")).toBeTruthy();
    expect(screen.getByText("Banned: spam")).toBeTruthy();
    expect(screen.getByText("You")).toBeTruthy();
    expect(screen.queryByRole("columnheader", { name: "Actions" })).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows empty and populated category states", () => {
    const { rerender } = render(<CategoryManager categories={[]} />);
    expect(screen.getByText(/No categories yet/)).toBeTruthy();
    rerender(<CategoryManager categories={[{ id: 1, name: "General", slug: "general", postCount: 1 }]} />);
    expect(screen.getByText("General")).toBeTruthy();
    expect(screen.getByText(/1 post/)).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Rename General" })).toBeTruthy();
  });

  it("shows category creation and rename feedback", async () => {
    mocks.createCategory.mockResolvedValue({ success: "Created" });
    mocks.updateCategory.mockResolvedValue({ error: "Name already exists" });
    const { container } = render(<CategoryManager categories={[{ id: 1, name: "General", slug: "general", postCount: 2 }]} />);
    fireEvent.change(screen.getByLabelText("New category name"), { target: { value: "Humor" } });
    fireEvent.submit(container.querySelector("form")!);
    expect(await screen.findByText("Created")).toBeTruthy();
    fireEvent.change(screen.getByRole("textbox", { name: "Rename General" }), { target: { value: "Humor" } });
    fireEvent.submit(container.querySelectorAll("form")[1]);
    expect(await screen.findByText("Name already exists")).toBeTruthy();
  });

  it("shows category creation errors and rename success", async () => {
    mocks.createCategory.mockResolvedValue({ error: "Invalid category" });
    mocks.updateCategory.mockResolvedValue({ success: "Renamed" });
    const { container } = render(<CategoryManager categories={[{ id: 1, name: "General", slug: "general", postCount: 1 }]} />);
    fireEvent.change(screen.getByLabelText("New category name"), { target: { value: "Wrong" } });
    fireEvent.submit(container.querySelector("form")!);
    expect(await screen.findByText("Invalid category")).toBeTruthy();
    fireEvent.submit(container.querySelectorAll("form")[1]);
    expect(await screen.findByText("Renamed")).toBeTruthy();
  });

  it("shows an unverified account", () => {
    render(<AdminUsers users={[{ ...person, emailVerified: false }]} currentUserId="admin" />);
    expect(screen.getByText("Unverified")).toBeTruthy();
  });

  it("shows a ban without a reason", () => {
    render(<AdminUsers users={[{ ...person, role: "admin", banned: true, banReason: null }]} currentUserId="owner" />);
    expect(screen.getByText("Banned")).toBeTruthy();
  });

  it("shows deletion errors for categories still in use", async () => {
    mocks.deleteCategory.mockResolvedValue({ error: "Category still has posts" });
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    const { container } = render(<CategoryManager categories={[{ id: 1, name: "General", slug: "general", postCount: 2 }]} />);
    fireEvent.submit(container.querySelectorAll("form")[2]);
    expect(await screen.findByText("Category still has posts")).toBeTruthy();
    confirm.mockRestore();
  });

  it("reports profile name failures", async () => {
    mocks.updateUser.mockResolvedValue({ error: { message: "Name rejected" } });
    render(<ProfileForm initialName="Reader" email="reader@example.com" emailVerified role="user" avatarUrl="/avatar" memberSince="Dec 24" />);
    fireEvent.click(screen.getByRole("button", { name: "Save name" }));
    expect(await screen.findByText("Name rejected")).toBeTruthy();
  });

  it("shows fallback profile errors when the auth service omits a message", async () => {
    mocks.updateUser.mockResolvedValue({ error: {} });
    mocks.changePassword.mockResolvedValue({ error: {} });
    render(<ProfileForm initialName="Reader" email="reader@example.com" emailVerified role="user" avatarUrl="/avatar" memberSince="Dec 24" />);
    fireEvent.click(screen.getByRole("button", { name: "Save name" }));
    expect(await screen.findByText("Could not update your name.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Current password"), { target: { value: "oldpassword" } });
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "password123" } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "password123" } });
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText("Could not change your password.")).toBeTruthy();
  });

  it("handles missing fields in tampered profile forms as empty values", async () => {
    const { container } = render(<ProfileForm initialName="Reader" email="reader@example.com" emailVerified role="user" avatarUrl="/avatar" memberSince="Dec 24" />);
    const [nameForm, passwordForm] = Array.from(container.querySelectorAll("form"));
    nameForm.querySelector("input")!.remove();
    fireEvent.submit(nameForm);
    await waitFor(() => expect(mocks.updateUser).toHaveBeenCalledWith({ name: "" }));
    passwordForm.querySelectorAll("input").forEach((input) => input.remove());
    fireEvent.submit(passwordForm);
    await waitFor(() => expect(mocks.changePassword).toHaveBeenCalledWith({ currentPassword: "", newPassword: "" }));
  });

  it("updates the profile name and reports password mismatch", async () => {
    render(<ProfileForm initialName="Reader" email="reader@example.com" emailVerified role="user" avatarUrl="https://example.com/avatar.png" memberSince="Dec 24" />);
    fireEvent.change(screen.getByRole("textbox", { name: "Display name" }), { target: { value: "New Reader" } });
    fireEvent.click(screen.getByRole("button", { name: "Save name" }));
    await waitFor(() => expect(mocks.updateUser).toHaveBeenCalledWith({ name: "New Reader" }));
    expect(screen.getByText("Display name updated.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Current password"), { target: { value: "oldpassword" } });
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "password123" } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "different123" } });
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText("New passwords do not match.")).toBeTruthy();
    expect(mocks.changePassword).not.toHaveBeenCalled();
  });

  it("changes a matching password and shows API errors", async () => {
    mocks.changePassword.mockResolvedValueOnce({ error: { message: "Wrong current password" } }).mockResolvedValueOnce({ error: null });
    render(<ProfileForm initialName="Reader" email="reader@example.com" emailVerified={false} role="user" avatarUrl="https://example.com/avatar.png" memberSince="Dec 24" />);
    fireEvent.change(screen.getByLabelText("Current password"), { target: { value: "oldpassword" } });
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "password123" } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "password123" } });
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText("Wrong current password")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText("Password changed.")).toBeTruthy();
  });
});
