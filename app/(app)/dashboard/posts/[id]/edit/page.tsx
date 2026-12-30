import { redirect } from "next/navigation";
import { PageHeader } from "@/components/app/AppShell";
import { ConfirmButton } from "@/components/app/ConfirmButton";
import {
  PostEditor,
  type EditorIntent,
} from "@/components/editor/PostEditor";
import { deletePost, updatePost } from "@/lib/actions/posts";
import { requireUser } from "@/lib/authz";
import { getPostById, listCategories } from "@/lib/queries";

type Params = Promise<{ id: string }>;

// Auth-gated: the session check must resolve before this page can render.
export const instant = false;

export default async function EditPostPage({ params }: { params: Params }) {
  const { id } = await params;
  const postId = Number.parseInt(id, 10);
  const user = await requireUser("/dashboard/posts");
  const isAdmin = user.role === "admin";

  if (!Number.isInteger(postId) || postId <= 0) {
    redirect("/dashboard/posts");
  }

  const [post, categories] = await Promise.all([
    getPostById(postId),
    listCategories(),
  ]);
  if (!post || (post.authorId !== user.id && !isAdmin)) {
    redirect("/dashboard/posts");
  }

  let intents: EditorIntent[];
  let notice: string | undefined;
  if (isAdmin) {
    intents =
      post.status === "published"
        ? [
            { value: "draft", label: "Move to draft" },
            { value: "published", label: "Publish changes", primary: true },
          ]
        : [
            { value: "draft", label: "Save draft" },
            { value: "published", label: "Publish now", primary: true },
          ];
  } else if (post.status === "published") {
    intents = [
      { value: "draft", label: "Withdraw to draft" },
      { value: "pending", label: "Save & submit for review", primary: true },
    ];
    notice =
      "This post is live. Saving changes will take it off the public feed until an admin approves the new version.";
  } else if (post.status === "pending") {
    intents = [
      { value: "draft", label: "Withdraw to draft" },
      { value: "pending", label: "Save changes", primary: true },
    ];
    notice =
      "This post is waiting for admin approval. Your edits will be reviewed before publishing.";
  } else {
    intents = [
      { value: "draft", label: "Save draft" },
      { value: "pending", label: "Submit for review", primary: true },
    ];
  }

  return (
    <>
      <PageHeader
        title="Edit post"
        description={`Status: ${post.status}${isAdmin && post.authorId !== user.id ? ` · by ${post.authorName}` : ""}`}
      />

      <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
        <PostEditor
          action={updatePost.bind(null, post.id)}
          categories={categories.map((item) => ({
            id: item.id,
            name: item.name,
          }))}
          intents={intents}
          initial={{
            title: post.title,
            content: post.content,
            coverImageUrl: post.coverImageUrl,
            categoryId: post.categoryId,
          }}
          rejectionReason={post.rejectionReason}
          slugLocked={post.slugLocked}
          notice={notice}
        />
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-white px-5 py-4">
        <p className="text-sm text-stone-600">
          Deleting removes the post, its likes and its comments permanently.
        </p>
        <form action={deletePost.bind(null, post.id)}>
          <ConfirmButton
            confirmMessage="Delete this post permanently?"
            className="rounded-lg border border-red-200 bg-white px-4 py-2 font-semibold text-red-700 transition hover:bg-red-50"
          >
            Delete post
          </ConfirmButton>
        </form>
      </div>
    </>
  );
}
