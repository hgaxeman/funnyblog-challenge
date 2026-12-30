// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { LikeButton } from "@/components/public/LikeButton";
import { CommentSection } from "@/components/public/CommentSection";
import { CommentForm } from "@/components/public/CommentForm";
import { SignOutButton } from "@/components/app/SignOutButton";
import { ConfirmButton } from "@/components/app/ConfirmButton";
import { StatusBadge } from "@/components/app/StatusBadge";

const mocks = vi.hoisted(() => ({
  toggleLike: vi.fn(),
  createComment: vi.fn(),
  signOut: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("@/lib/actions/interactions", () => ({
  toggleLike: mocks.toggleLike,
  createComment: mocks.createComment,
  deleteComment: vi.fn(),
}));
vi.mock("@/lib/auth-client", () => ({ signOut: mocks.signOut }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }) }));

describe("small interaction components", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.signOut.mockResolvedValue(undefined);
  });
  afterEach(cleanup);

  it("prompts guests to sign in before liking or commenting", () => {
    render(<><LikeButton postId={7} slug="sample" initialCount={2} initialLiked={false} isSignedIn={false} /><CommentForm slug="sample" isSignedIn={false} /></>);
    expect(screen.getByRole("link", { name: "Sign in to like this post" }).getAttribute("href")).toContain("/login?next=");
    expect(screen.getByText("to join the discussion.")).toBeTruthy();
  });

  it("shows a failed signed-in comment submission", async () => {
    mocks.createComment.mockResolvedValue({ error: "Comment rejected" });
    const { container } = render(<CommentForm slug="sample" isSignedIn />);
    fireEvent.change(container.querySelector("textarea")!, { target: { value: "Hello" } });
    fireEvent.submit(container.querySelector("form")!);
    expect(await screen.findByText("Comment rejected")).toBeTruthy();
    expect(mocks.createComment).toHaveBeenCalledWith("sample", {}, expect.any(FormData));
  });

  it("updates a like count and restores it when the action fails", async () => {
    mocks.toggleLike.mockResolvedValueOnce({ liked: true, count: 3 }).mockRejectedValueOnce(new Error("offline"));
    render(<LikeButton postId={7} slug="sample" initialCount={2} initialLiked={false} isSignedIn />);
    fireEvent.click(screen.getByRole("button", { name: "Like this post" }));
    expect(await screen.findByRole("button", { name: "Unlike this post" })).toHaveProperty("textContent", "3");
    fireEvent.click(screen.getByRole("button", { name: "Unlike this post" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Unlike this post" }).textContent).toBe("3"));
    expect(mocks.toggleLike).toHaveBeenCalledTimes(2);
  });

  it("shows comment counts and delete control only to an authorized viewer", () => {
    const comment = {
      id: 4, body: "Nice post", createdAt: new Date("2026-12-24T10:00:00Z"), updatedAt: new Date("2026-12-24T10:00:00Z"),
      author: { id: "writer", name: "Writer", avatarUrl: "https://example.com/avatar.png" },
      postId: 7, postTitle: "Sample", postSlug: "sample", postStatus: "published" as const,
    };
    const { rerender } = render(<CommentSection slug="sample" comments={[]} isSignedIn={false} viewerIsAdmin={false} />);
    expect(screen.getByText(/No comments yet/)).toBeTruthy();
    rerender(<CommentSection slug="sample" comments={[comment]} isSignedIn viewerId="reader" viewerIsAdmin={false} />);
    expect(screen.getByText("1 Comment")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
    rerender(<CommentSection slug="sample" comments={[comment]} isSignedIn viewerId="writer" viewerIsAdmin={false} />);
    expect(screen.getByRole("button", { name: "Delete" })).toBeTruthy();
  });

  it("confirms destructive actions and signs out through the router", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<><ConfirmButton confirmMessage="Delete it?">Delete</ConfirmButton><SignOutButton /></>);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(confirm).toHaveBeenCalledWith("Delete it?");
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/login"));
    expect(mocks.refresh).toHaveBeenCalled();
    confirm.mockRestore();
  });

  it("allows a confirmed destructive action to submit", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<ConfirmButton confirmMessage="Delete it?">Delete</ConfirmButton>);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(confirm).toHaveBeenCalledWith("Delete it?");
    confirm.mockRestore();
  });

  it("ignores repeated like clicks while a request is pending", async () => {
    mocks.toggleLike.mockReturnValue(new Promise(() => {}));
    render(<LikeButton postId={7} slug="sample" initialCount={2} initialLiked={false} isSignedIn />);
    fireEvent.click(screen.getByRole("button", { name: "Like this post" }));
    fireEvent.click(screen.getByRole("button", { name: "Unlike this post" }));
    expect(mocks.toggleLike).toHaveBeenCalledTimes(1);
  });

  it("labels every post status", () => {
    render(<>{(["draft", "pending", "published", "rejected"] as const).map((status) => <StatusBadge key={status} status={status} />)}</>);
    for (const label of ["Draft", "Pending review", "Published", "Rejected"]) expect(screen.getByText(label)).toBeTruthy();
  });
});
