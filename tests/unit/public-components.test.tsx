// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { IntroSection } from "@/components/public/IntroSection";
import { PostCard } from "@/components/public/PostCard";
import { Sidebar } from "@/components/public/Sidebar";
import { MarkdownContent } from "@/components/public/MarkdownContent";

const post = {
  id: 1, slug: "hello", title: "Hello", excerpt: "A story", category: { id: 1, slug: "general", name: "General" },
  author: { id: "writer", name: "Writer", avatarUrl: "/avatar.png" }, likeCount: 2, commentCount: 3,
  createdAt: new Date("2026-01-01T00:00:00Z"), publishedAt: new Date("2026-01-02T00:00:00Z"), coverImageUrl: "/cover.png",
} as Parameters<typeof PostCard>[0]["post"];

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("public content components", () => {
  it("renders post metadata, cover and links", () => {
    render(<PostCard post={post} />);
    expect(screen.getByRole("link", { name: "Hello" }).getAttribute("href")).toBe("/posts/hello");
    expect(screen.getByText("General")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();
    expect(screen.getByText("3")).toBeTruthy();
    expect(document.querySelector('img[src="/avatar.png"]')).toBeTruthy();
  });

  it("renders cards without a cover or publication date", () => {
    const { container } = render(<PostCard post={{ ...post, coverImageUrl: null, publishedAt: null }} />);
    expect(container.querySelector(".image.featured")).toBeNull();
    expect(container.querySelector("time")?.getAttribute("datetime")).toBe(post.createdAt.toISOString());
  });

  it("shows recent sidebar posts and the empty state", () => {
    const { rerender } = render(<Sidebar recentPosts={[]} />);
    expect(screen.getByText("About")).toBeTruthy();
    expect(document.querySelector(".mini-posts")).toBeNull();
    rerender(<Sidebar recentPosts={[post, { ...post, id: 2, slug: "second", coverImageUrl: null, publishedAt: null }]} />);
    expect(document.querySelectorAll(".mini-post")).toHaveLength(2);
    expect(document.querySelectorAll("ul.posts li")).toHaveLength(2);
  });

  it("moves the intro with the responsive breakpoint and removes its listener", () => {
    const listeners: Array<() => void> = [];
    const media = { matches: true, addEventListener: vi.fn((_name: string, fn: () => void) => listeners.push(fn)), removeEventListener: vi.fn() };
    vi.stubGlobal("matchMedia", vi.fn(() => media));
    const host = document.createElement("div");
    host.innerHTML = '<div id="main"></div><div id="sidebar"></div>';
    document.body.append(host);
    const { unmount } = render(<IntroSection />);
    expect(host.querySelector("#main #intro")).toBeTruthy();
    media.matches = false;
    fireEvent(window, new Event("resize"));
    listeners[0]();
    expect(host.querySelector("#sidebar #intro")).toBeTruthy();
    unmount();
    expect(media.removeEventListener).toHaveBeenCalledWith("change", listeners[0]);
    host.remove();
  });

  it("leaves the intro in place if the page columns are absent", () => {
    const media = { matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() };
    vi.stubGlobal("matchMedia", vi.fn(() => media));
    const { container } = render(<IntroSection />);
    expect(container.querySelector("#intro")).toBeTruthy();
  });

  it("renders Markdown as text without executing raw HTML", () => {
    render(<MarkdownContent content={'# Heading\n\n<script>alert(1)</script>'} />);
    expect(screen.getByRole("heading", { name: "Heading" })).toBeTruthy();
    expect(document.querySelector("script")).toBeNull();
    expect(screen.getByText(/<script>/)).toBeTruthy();
  });
});
