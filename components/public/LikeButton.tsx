"use client";

import { useState } from "react";
import Link from "next/link";
import { toggleLike } from "@/lib/actions/interactions";

interface LikeButtonProps {
  postId: number;
  slug: string;
  initialCount: number;
  initialLiked: boolean;
  isSignedIn: boolean;
}

export function LikeButton({
  postId,
  slug,
  initialCount,
  initialLiked,
  isSignedIn,
}: LikeButtonProps) {
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [pending, setPending] = useState(false);

  async function handleClick() {
    if (pending) return;
    const previousLiked = liked;
    const previousCount = count;
    setLiked(!liked);
    setCount((value) => (liked ? value - 1 : value + 1));
    setPending(true);
    try {
      const result = await toggleLike(postId);
      setLiked(result.liked);
      setCount(result.count);
    } catch {
      setLiked(previousLiked);
      setCount(previousCount);
    } finally {
      setPending(false);
    }
  }

  if (!isSignedIn) {
    return (
      <Link
        href={`/login?next=${encodeURIComponent(`/posts/${slug}`)}`}
        className="icon solid fa-heart"
        aria-label="Sign in to like this post"
      >
        {count}
      </Link>
    );
  }

  return (
    <a
      href="#"
      role="button"
      aria-pressed={liked}
      aria-busy={pending}
      aria-disabled={pending}
      aria-label={liked ? "Unlike this post" : "Like this post"}
      className="icon solid fa-heart"
      style={liked ? { color: "#2ebaae" } : undefined}
      onClick={(event) => {
        event.preventDefault();
        void handleClick();
      }}
    >
      {count}
    </a>
  );
}
