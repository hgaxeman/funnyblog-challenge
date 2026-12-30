import Link from "next/link";
import type { PublishedPostListItem } from "@/lib/queries";
import { formatDate } from "@/lib/site";
import { IntroSection } from "./IntroSection";

export function Sidebar({
  recentPosts,
}: {
  recentPosts: PublishedPostListItem[];
}) {
  const miniPosts = recentPosts.slice(0, 4);
  const listPosts = recentPosts.slice(0, 5);

  return (
    <section id="sidebar">
      <IntroSection />

      {miniPosts.length > 0 ? (
        <section>
          <div className="mini-posts">
            {miniPosts.map((post) => (
              <article className="mini-post" key={post.id}>
                <header>
                  <h3>
                    <Link href={`/posts/${post.slug}`}>{post.title}</Link>
                  </h3>
                  <time
                    className="published"
                    dateTime={(post.publishedAt ?? post.createdAt).toISOString()}
                  >
                    {formatDate(post.publishedAt ?? post.createdAt)}
                  </time>
                  <span className="author">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={post.author.avatarUrl} alt={post.author.name} />
                  </span>
                </header>
                {post.coverImageUrl ? (
                  <Link href={`/posts/${post.slug}`} className="image">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={post.coverImageUrl} alt="" />
                  </Link>
                ) : null}
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {listPosts.length > 0 ? (
        <section>
          <ul className="posts">
            {listPosts.map((post) => (
              <li key={post.id}>
                <article>
                  <header>
                    <h3>
                      <Link href={`/posts/${post.slug}`}>{post.title}</Link>
                    </h3>
                    <time
                      className="published"
                      dateTime={(post.publishedAt ?? post.createdAt).toISOString()}
                    >
                      {formatDate(post.publishedAt ?? post.createdAt)}
                    </time>
                  </header>
                  {post.coverImageUrl ? (
                    <Link href={`/posts/${post.slug}`} className="image">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={post.coverImageUrl} alt="" />
                    </Link>
                  ) : null}
                </article>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="blurb">
        <h2>About</h2>
        <p>
          FunnyBlog is a community blog. Register, draft a post in Markdown,
          send it for approval, and — once published — readers can like it
          and join the conversation below it.
        </p>
        <ul className="actions">
          <li>
            <Link href="/register" className="button">
              Start writing
            </Link>
          </li>
        </ul>
      </section>

      <section id="footer">
        <p className="copyright">
          &copy; {new Date().getFullYear()} FunnyBlog. Layout adapted from
          Future Imperfect by HTML5 UP.
        </p>
      </section>
    </section>
  );
}
