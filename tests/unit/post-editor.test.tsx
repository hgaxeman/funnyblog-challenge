// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PostEditor } from "@/components/editor/PostEditor";

const mocks = vi.hoisted(() => ({ upload: vi.fn() }));
vi.mock("@vercel/blob/client", () => ({ upload: mocks.upload }));
vi.mock("@/components/public/MarkdownContent", () => ({ MarkdownContent: ({ content }: { content: string }) => <p>Rendered: {content}</p> }));

const props = {
  action: vi.fn(async () => ({})),
  categories: [{ id: 1, name: "General" }],
  intents: [{ value: "draft" as const, label: "Save draft" }, { value: "pending" as const, label: "Submit", primary: true }],
};

function file(name: string, type: string, size = 3) {
  return new File([new Uint8Array(size)], name, { type });
}

describe("post editor", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.upload.mockResolvedValue({ url: "https://blob.example/image.png" }); });
  afterEach(cleanup);

  it("edits title and content, previews Markdown, and shows editorial notices", () => {
    const { container } = render(<PostEditor {...props} notice="Review required" rejectionReason="Needs sources" />);
    expect(screen.getByText(/Review required/)).toBeTruthy();
    expect(screen.getByText(/Needs sources/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "A New Post" } });
    expect(screen.getByText(/\/posts\/a-new-post/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Preview" }));
    expect(screen.getByText("Nothing to preview yet.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Write" }));
    fireEvent.change(container.querySelector("textarea")!, { target: { value: "## Hello" } });
    fireEvent.click(screen.getByRole("button", { name: "Preview" }));
    expect(screen.getByText("Rendered: ## Hello")).toBeTruthy();
  });

  it("preserves the locked slug and can remove an existing cover", () => {
    render(<PostEditor {...props} initial={{ title: "Old", content: "Body", coverImageUrl: "https://example.com/old.png", categoryId: 1 }} slugLocked />);
    expect(screen.getByText(/URL slug is locked/)).toBeTruthy();
    expect((screen.getByRole("img", { name: "Cover preview" }) as HTMLImageElement).src).toContain("old.png");
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(screen.queryByRole("img", { name: "Cover preview" })).toBeNull();
  });

  it("rejects nonimages and oversized images before uploading", async () => {
    const { container } = render(<PostEditor {...props} />);
    const cover = container.querySelector('input[type="file"]')!;
    fireEvent.change(cover, { target: { files: [file("bad.txt", "text/plain")] } });
    expect(screen.getByRole("alert").textContent).toContain("Choose an image file");
    fireEvent.change(cover, { target: { files: [file("huge.png", "image/png", 10 * 1024 * 1024 + 1)] } });
    expect(screen.getByRole("alert").textContent).toContain("10 MB");
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it("uploads a sanitized cover and reports upload failures", async () => {
    const { container } = render(<PostEditor {...props} />);
    const cover = container.querySelector('input[type="file"]')!;
    fireEvent.change(cover, { target: { files: [file("My Cover!.PNG", "image/png")] } });
    await waitFor(() => expect(mocks.upload).toHaveBeenCalledWith("covers/my-cover.png", expect.any(File), expect.objectContaining({ handleUploadUrl: "/api/uploads" })));
    expect(await screen.findByRole("img", { name: "Cover preview" })).toBeTruthy();
    mocks.upload.mockRejectedValueOnce(new Error("offline"));
    fireEvent.change(cover, { target: { files: [file("next.png", "image/png")] } });
    expect(await screen.findByText(/Image upload failed/)).toBeTruthy();
  });

  it("inserts an uploaded image at the cursor without losing surrounding content", async () => {
    const { container } = render(<PostEditor {...props} initial={{ title: "Old", content: "BeforeAfter", coverImageUrl: null, categoryId: 1 }} />);
    const textarea = container.querySelector("textarea")!;
    textarea.setSelectionRange(6, 6);
    const inline = container.querySelectorAll('input[type="file"]')[1];
    fireEvent.change(inline, { target: { files: [file("inline-photo.png", "image/png")] } });
    await waitFor(() => expect(textarea.value).toContain("Before\n![inline photo](https://blob.example/image.png)\nAfter"));
    expect(mocks.upload).toHaveBeenCalledWith("posts/inline-photo.png", expect.any(File), expect.any(Object));
  });

  it("opens both image pickers from their controls", () => {
    const { container } = render(<PostEditor {...props} />);
    const [cover, inline] = Array.from(container.querySelectorAll('input[type="file"]'));
    const coverClick = vi.spyOn(cover as HTMLInputElement, "click").mockImplementation(() => {});
    const inlineClick = vi.spyOn(inline as HTMLInputElement, "click").mockImplementation(() => {});
    fireEvent.click(screen.getByRole("button", { name: "Upload cover" }));
    fireEvent.click(screen.getByRole("button", { name: "Insert image" }));
    expect(coverClick).toHaveBeenCalledOnce();
    expect(inlineClick).toHaveBeenCalledOnce();
  });

  it("uses a safe filename when the upload name has no usable letters or extension", async () => {
    const { container } = render(<PostEditor {...props} />);
    fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [file("!!!", "image/png")] } });
    await waitFor(() => expect(mocks.upload).toHaveBeenCalledWith("covers/image.jpg", expect.any(File), expect.any(Object)));
  });

  it("ignores file chooser cancellation and preserves existing newline placement", async () => {
    const { container } = render(<PostEditor {...props} initial={{ title: "Old", content: "Before\nAfter", coverImageUrl: null, categoryId: 1 }} />);
    const [cover, inline] = Array.from(container.querySelectorAll('input[type="file"]'));
    fireEvent.change(cover, { target: { files: [] } });
    fireEvent.change(inline, { target: { files: [] } });
    expect(mocks.upload).not.toHaveBeenCalled();
    const textarea = container.querySelector("textarea")!;
    textarea.setSelectionRange(7, 7);
    fireEvent.change(inline, { target: { files: [file("pic.png", "image/png")] } });
    await waitFor(() => expect(textarea.value).toContain("Before\n![pic](https://blob.example/image.png)\nAfter"));
  });

  it("places an uploaded image at the end if preview hides the editor before completion", async () => {
    let finish!: (value: { url: string }) => void;
    mocks.upload.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    const { container } = render(<PostEditor {...props} initial={{ title: "Old", content: "Body", coverImageUrl: null, categoryId: 1 }} />);
    fireEvent.change(container.querySelectorAll('input[type="file"]')[1], { target: { files: [file("pic.png", "image/png")] } });
    fireEvent.click(screen.getByRole("button", { name: "Preview" }));
    finish({ url: "https://blob.example/image.png" });
    expect(await screen.findByText(/Rendered: Body/)).toBeTruthy();
    await waitFor(() => expect(screen.getByText((_, element) => element?.tagName === "P" && Boolean(element.textContent?.includes("![pic]")))).toBeTruthy());
  });

  it("shows server action errors and a pending save state", async () => {
    let finish!: (value: { error?: string }) => void;
    const action = vi.fn(() => new Promise<{ error?: string }>((resolve) => { finish = resolve; }));
    const { container } = render(<PostEditor {...props} action={action} />);
    fireEvent.submit(container.querySelector("form")!);
    expect((await screen.findAllByText("Saving…")).length).toBeGreaterThan(0);
    finish({ error: "Post changed on server" });
    expect((await screen.findByRole("alert")).textContent).toContain("Post changed on server");
  });
});
