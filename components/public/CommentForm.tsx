"use client";

import { useActionState } from "react";
import Link from "next/link";
import {
  createComment,
  type CommentFormState,
} from "@/lib/actions/interactions";

export function CommentForm({
  slug,
  isSignedIn,
}: {
  slug: string;
  isSignedIn: boolean;
}) {
  const [state, action, pending] = useActionState<CommentFormState, FormData>(
    async (prevState: CommentFormState, formData: FormData) =>
      createComment(slug, prevState, formData),
    {},
  );

  if (!isSignedIn) {
    return (
      <p>
        <Link href={`/login?next=${encodeURIComponent(`/posts/${slug}#comments`)}`}>
          Sign in
        </Link>{" "}
        to join the discussion.
      </p>
    );
  }

  return (
    <form action={action}>
      <div className="row gtr-uniform">
        <div className="col-12">
          <textarea
            id="comment-body"
            name="body"
            rows={4}
            maxLength={1000}
            placeholder="Write a comment…"
            required
          />
        </div>
        {state.error ? (
          <div className="col-12">
            <p style={{ color: "#b42318" }}>{state.error}</p>
          </div>
        ) : null}
        <div className="col-12">
          <ul className="actions">
            <li>
              <input
                type="submit"
                value={pending ? "Posting…" : "Post comment"}
                disabled={pending}
              />
            </li>
          </ul>
        </div>
      </div>
    </form>
  );
}
