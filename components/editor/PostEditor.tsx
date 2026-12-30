"use client";

import { useActionState, useRef, useState } from "react";
import { upload } from "@vercel/blob/client";
import type { PostFormState } from "@/lib/actions/posts";
import { slugify } from "@/lib/blog-utils";
import { MarkdownContent } from "@/components/public/MarkdownContent";

export interface EditorCategory {
  id: number;
  name: string;
}

export interface EditorIntent {
  value: "draft" | "pending" | "published";
  label: string;
  primary?: boolean;
}

interface PostEditorProps {
  action: (
    prevState: PostFormState | undefined,
    formData: FormData,
  ) => Promise<PostFormState>;
  categories: EditorCategory[];
  intents: EditorIntent[];
  initial?: {
    title: string;
    content: string;
    coverImageUrl: string | null;
    categoryId: number;
  };
  notice?: string;
  rejectionReason?: string | null;
  slugLocked?: boolean;
}

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;

function sanitizeFileName(name: string) {
  const extension = name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "");
  const base = name
    .replace(/\.[^.]*$/, "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `${base || "image"}.${extension || "jpg"}`;
}

export function PostEditor({
  action,
  categories,
  intents,
  initial,
  notice,
  rejectionReason,
  slugLocked,
}: PostEditorProps) {
  const [state, dispatch, pending] = useActionState<
    PostFormState | undefined,
    FormData
  >(action, undefined);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [content, setContent] = useState(initial?.content ?? "");
  const [coverUrl, setCoverUrl] = useState(initial?.coverImageUrl ?? "");
  const [preview, setPreview] = useState(false);
  const [uploading, setUploading] = useState<"cover" | "inline" | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const coverInputRef = useRef<HTMLInputElement>(null);
  const inlineInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  async function uploadImage(file: File, kind: "cover" | "inline") {
    setUploadError(null);
    if (!file.type.startsWith("image/")) {
      setUploadError("Choose an image file (JPG, PNG, WebP, GIF or AVIF).");
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setUploadError("Images must be 10 MB or smaller.");
      return;
    }

    setUploading(kind);
    try {
      const pathname = `${kind === "cover" ? "covers" : "posts"}/${sanitizeFileName(file.name)}`;
      const blob = await upload(pathname, file, {
        access: "public",
        handleUploadUrl: "/api/uploads",
        contentType: file.type,
      });

      if (kind === "cover") {
        setCoverUrl(blob.url);
        return;
      }

      const textarea = textareaRef.current;
      const alt = file.name.replace(/\.[^.]*$/, "").replace(/[_-]+/g, " ");
      const markdown = `![${alt}](${blob.url})`;
      const start = textarea?.selectionStart ?? content.length;
      const end = textarea?.selectionEnd ?? content.length;
      const next =
        content.slice(0, start) +
        (start > 0 && !content.slice(0, start).endsWith("\n") ? "\n" : "") +
        markdown +
        "\n" +
        content.slice(end);
      setContent(next);
      window.setTimeout(() => textarea?.focus(), 0);
    } catch {
      setUploadError(
        "Image upload failed. Check BLOB_READ_WRITE_TOKEN and try again.",
      );
    } finally {
      setUploading(null);
    }
  }

  const inputClass =
    "mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-stone-900 shadow-sm outline-none focus:border-stone-900 focus:ring-2 focus:ring-stone-900/10";

  return (
    <form action={dispatch} className="space-y-6">
      {state?.error ? (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {state.error}
        </p>
      ) : null}
      {uploadError ? (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {uploadError}
        </p>
      ) : null}
      {rejectionReason ? (
        <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
          <strong>Rejected by an admin.</strong> Reason: {rejectionReason}{" "}
          Edit the post and submit it again for review.
        </div>
      ) : null}
      {notice ? (
        <div className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {notice}
        </div>
      ) : null}

      <div>
        <label htmlFor="title" className="text-sm font-medium text-stone-800">
          Title
        </label>
        <input
          id="title"
          name="title"
          type="text"
          required
          maxLength={200}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className={inputClass}
          placeholder="A title worth clicking"
        />
        <p className="mt-1 text-xs text-stone-500">
          {slugLocked
            ? "URL slug is locked because this post has been published before."
            : `URL will be /posts/${slugify(title) || "…"}`}
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="categoryId" className="text-sm font-medium text-stone-800">
            Category
          </label>
          <select
            id="categoryId"
            name="categoryId"
            required
            defaultValue={initial?.categoryId ?? ""}
            className={inputClass}
          >
            <option value="" disabled>
              Choose a category
            </option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className="text-sm font-medium text-stone-800">Cover image</span>
          <input type="hidden" name="coverImageUrl" value={coverUrl} />
          <input
            ref={coverInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void uploadImage(file, "cover");
            }}
          />
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => coverInputRef.current?.click()}
              disabled={uploading !== null}
              className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-semibold hover:bg-stone-100 disabled:opacity-60"
            >
              {uploading === "cover" ? "Uploading…" : "Upload cover"}
            </button>
            {coverUrl ? (
              <button
                type="button"
                onClick={() => setCoverUrl("")}
                className="rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
              >
                Remove
              </button>
            ) : null}
            <span className="text-xs text-stone-500">Optional · max 10 MB</span>
          </div>
          {coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={coverUrl}
              alt="Cover preview"
              className="mt-3 max-h-48 w-auto rounded-lg border border-stone-200 object-cover"
            />
          ) : null}
        </div>
      </div>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-medium text-stone-800">
            Content (Markdown)
          </span>
          <div className="flex items-center gap-2">
            <input
              ref={inlineInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void uploadImage(file, "inline");
              }}
            />
            <button
              type="button"
              onClick={() => inlineInputRef.current?.click()}
              disabled={uploading !== null}
              className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-stone-100 disabled:opacity-60"
            >
              {uploading === "inline" ? "Uploading…" : "Insert image"}
            </button>
            <div className="overflow-hidden rounded-lg border border-stone-300 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setPreview(false)}
                className={`px-3 py-1.5 ${!preview ? "bg-stone-900 text-white" : "bg-white"}`}
              >
                Write
              </button>
              <button
                type="button"
                onClick={() => setPreview(true)}
                className={`px-3 py-1.5 ${preview ? "bg-stone-900 text-white" : "bg-white"}`}
              >
                Preview
              </button>
            </div>
          </div>
        </div>

        {preview ? (
          <div className="prose-body mt-2 min-h-64 rounded-lg border border-stone-300 bg-white px-5 py-4 text-stone-800">
            {content.trim() ? (
              <MarkdownContent content={content} />
            ) : (
              <p className="text-stone-400">Nothing to preview yet.</p>
            )}
          </div>
        ) : (
          <textarea
            ref={textareaRef}
            id="content"
            name="content"
            required
            rows={16}
            value={content}
            onChange={(event) => setContent(event.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 font-mono text-sm leading-relaxed text-stone-900 shadow-sm outline-none focus:border-stone-900 focus:ring-2 focus:ring-stone-900/10"
            placeholder={"Write in Markdown…\n\n## A heading\n\n- one\n- two"}
          />
        )}
        <p className="mt-1 text-xs text-stone-500">
          Markdown only — raw HTML is rendered as text, never executed.
        </p>
      </div>

      <div className="flex flex-wrap gap-3 border-t border-stone-200 pt-5">
        {intents.map((intent) => (
          <button
            key={intent.value}
            type="submit"
            name="intent"
            value={intent.value}
            disabled={pending || uploading !== null}
            className={
              intent.primary
                ? "rounded-lg bg-stone-900 px-5 py-2.5 font-semibold text-white shadow-sm transition hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-60"
                : "rounded-lg border border-stone-300 bg-white px-5 py-2.5 font-semibold text-stone-800 transition hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-60"
            }
          >
            {pending ? "Saving…" : intent.label}
          </button>
        ))}
      </div>
    </form>
  );
}
