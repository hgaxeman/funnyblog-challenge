import { deleteComment } from "@/lib/actions/interactions";
import type { CommentRow } from "@/lib/queries";
import { formatDateTime } from "@/lib/site";
import { ConfirmButton } from "@/components/app/ConfirmButton";
import { CommentForm } from "./CommentForm";

export function CommentSection({
  slug,
  comments,
  isSignedIn,
  viewerId,
  viewerIsAdmin,
}: {
  slug: string;
  comments: CommentRow[];
  isSignedIn: boolean;
  viewerId?: string;
  viewerIsAdmin: boolean;
}) {
  return (
    <section id="comments" style={{ marginTop: "3em" }}>
      <h2 style={{ marginBottom: "1.5em" }}>
        {comments.length} {comments.length === 1 ? "Comment" : "Comments"}
      </h2>

      {comments.length > 0 ? (
        <div>
          {comments.map((item) => (
            <article
              key={item.id}
              style={{
                borderTop: "solid 1px rgba(160,160,160,0.3)",
                paddingTop: "1.5em",
                marginTop: "1.5em",
              }}
            >
              <header
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.75em",
                  marginBottom: "0.75em",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.author.avatarUrl}
                  alt=""
                  width={40}
                  height={40}
                  style={{ borderRadius: "50%" }}
                />
                <strong>{item.author.name}</strong>
                <time dateTime={item.createdAt.toISOString()}>
                  {formatDateTime(item.createdAt)}
                </time>
                {viewerId &&
                (item.author.id === viewerId || viewerIsAdmin) ? (
                  <form
                    action={deleteComment.bind(null, item.id)}
                    style={{ marginLeft: "auto" }}
                  >
                    <ConfirmButton
                      confirmMessage="Delete this comment?"
                      className="button small"
                    >
                      Delete
                    </ConfirmButton>
                  </form>
                ) : null}
              </header>
              <p style={{ whiteSpace: "pre-line" }}>{item.body}</p>
            </article>
          ))}
        </div>
      ) : (
        <p>No comments yet. Be the first to share your thoughts.</p>
      )}

      <h3 style={{ margin: "2em 0 1em" }}>Leave a comment</h3>
      <CommentForm slug={slug} isSignedIn={isSignedIn} />
    </section>
  );
}
