import Link from "next/link";
import { PageHeader } from "@/components/app/AppShell";
import { PostEditor, type EditorIntent } from "@/components/editor/PostEditor";
import { createPost } from "@/lib/actions/posts";
import { requireUser } from "@/lib/authz";
import { listCategories } from "@/lib/queries";

// Auth-gated: the session check must resolve before this page can render.
export const instant = false;

export default async function NewPostPage() {
  const user = await requireUser("/dashboard/posts/new");
  const categories = await listCategories();
  const isAdmin = user.role === "admin";

  const intents: EditorIntent[] = isAdmin
    ? [
        { value: "draft", label: "Save draft" },
        { value: "published", label: "Publish now", primary: true },
      ]
    : [
        { value: "draft", label: "Save draft" },
        { value: "pending", label: "Submit for review", primary: true },
      ];

  return (
    <>
      <PageHeader
        title="New post"
        description={
          isAdmin
            ? "As an admin, your posts can go live immediately."
            : "Save a draft, or submit it for admin approval when it is ready."
        }
      />

      {categories.length === 0 ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-800">
          No categories exist yet.{" "}
          {isAdmin ? (
            <Link href="/admin/categories" className="font-semibold underline">
              Create the first category
            </Link>
          ) : (
            "Ask an admin to create one before publishing."
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
          <PostEditor
            action={createPost}
            categories={categories.map((item) => ({
              id: item.id,
              name: item.name,
            }))}
            intents={intents}
          />
        </div>
      )}
    </>
  );
}
