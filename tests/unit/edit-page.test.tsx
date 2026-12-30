import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const mocks = vi.hoisted(() => ({ user: vi.fn(), post: vi.fn(), categories: vi.fn(), redirect: vi.fn((url: string) => { throw new Error(`redirect:${url}`); }), editorProps: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/authz", () => ({ requireUser: mocks.user }));
vi.mock("@/lib/queries", () => ({ getPostById: mocks.post, listCategories: mocks.categories }));
vi.mock("@/lib/actions/posts", () => ({ updatePost: vi.fn(), deletePost: vi.fn() }));
vi.mock("@/components/app/AppShell", () => ({ PageHeader: ({ title, description }: { title: string; description: string }) => <h1>{title}: {description}</h1> }));
vi.mock("@/components/app/ConfirmButton", () => ({ ConfirmButton: ({ children }: { children: React.ReactNode }) => <button>{children}</button> }));
vi.mock("@/components/editor/PostEditor", () => ({ PostEditor: (props: unknown) => { mocks.editorProps(props); return <div>Editor</div>; } }));
import EditPostPage from "@/app/(app)/dashboard/posts/[id]/edit/page";

const post = { id: 1, title: "Hello", content: "Body", coverImageUrl: null, categoryId: 2, slugLocked: false, rejectionReason: null, status: "draft", authorId: "writer", authorName: "Writer" };

async function render(id = "1") {
  return renderToStaticMarkup(await EditPostPage({ params: Promise.resolve({ id }) }));
}

describe("edit post page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.user.mockResolvedValue({ id: "writer", role: "user" });
    mocks.post.mockResolvedValue(post);
    mocks.categories.mockResolvedValue([{ id: 2, name: "General" }]);
  });

  it("rejects malformed IDs and inaccessible posts", async () => {
    await expect(render("0")).rejects.toThrow("redirect:/dashboard/posts");
    await expect(render("abc")).rejects.toThrow("redirect:/dashboard/posts");
    mocks.post.mockResolvedValue({ ...post, authorId: "other" });
    await expect(render()).rejects.toThrow("redirect:/dashboard/posts");
    mocks.post.mockResolvedValue(null);
    await expect(render()).rejects.toThrow("redirect:/dashboard/posts");
  });

  it("shows draft submission for the author", async () => {
    expect(await render()).toContain("Edit post");
    expect(mocks.editorProps.mock.lastCall![0]).toMatchObject({ intents: [{ value: "draft" }, { value: "pending", label: "Submit for review" }], categories: [{ id: 2, name: "General" }], initial: { title: "Hello" } });
  });

  it.each([
    ["pending", "Save changes", "waiting for admin approval"],
    ["published", "Save & submit for review", "take it off the public feed"],
  ])("shows the appropriate controls for an author's %s post", async (status, label, notice) => {
    mocks.post.mockResolvedValue({ ...post, status });
    await render();
    expect(mocks.editorProps.mock.lastCall![0].intents[1].label).toBe(label);
    expect(mocks.editorProps.mock.lastCall![0].notice).toContain(notice);
  });

  it.each([
    ["draft", "Publish now"],
    ["published", "Publish changes"],
  ])("lets an admin edit a %s post", async (status, label) => {
    mocks.user.mockResolvedValue({ id: "admin", role: "admin" });
    mocks.post.mockResolvedValue({ ...post, status });
    expect(await render()).toContain("by Writer");
    expect(mocks.editorProps.mock.lastCall![0].intents[1].label).toBe(label);
  });
});
