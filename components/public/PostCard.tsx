import Link from "next/link";
import type { PublishedPostListItem } from "@/lib/queries";
import { formatDate } from "@/lib/site";

export function PostCard({ post }: { post: PublishedPostListItem }) {
  const href = `/posts/${post.slug}`;
  const published = post.publishedAt ?? post.createdAt;

  return (
    <article className="post">
      <header>
        <div className="title">
          <h2>
            <Link href={href}>{post.title}</Link>
          </h2>
          <p>{post.excerpt}</p>
        </div>
        <div className="meta">
          <time className="published" dateTime={published.toISOString()}>
            {formatDate(published)}
          </time>
          <span className="author">
            <span className="name">{post.author.name}</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={post.author.avatarUrl} alt="" />
          </span>
        </div>
      </header>

      {post.coverImageUrl ? (
        <Link href={href} className="image featured">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={post.coverImageUrl} alt="" />
        </Link>
      ) : null}

      <p>{post.excerpt}</p>

      <footer>
        <ul className="actions">
          <li>
            <Link href={href} className="button large">
              Continue Reading
            </Link>
          </li>
        </ul>
        <ul className="stats">
          <li>{post.category.name}</li>
          <li>
            <Link href={href} className="icon solid fa-heart">
              {post.likeCount}
            </Link>
          </li>
          <li>
            <Link href={`${href}#comments`} className="icon solid fa-comment">
              {post.commentCount}
            </Link>
          </li>
        </ul>
      </footer>
    </article>
  );
}
