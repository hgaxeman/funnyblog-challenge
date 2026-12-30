import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/authz";
import { getPublishedPostBySlug } from "@/lib/queries";
import { formatDate } from "@/lib/site";
import { LikeButton } from "@/components/public/LikeButton";
import { MarkdownContent } from "@/components/public/MarkdownContent";
import { CommentSection } from "@/components/public/CommentSection";
import { SingleBodyClass } from "@/components/public/PublicShell";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getPublishedPostBySlug(slug);
  if (!data) return { title: "Post not found" };
  return {
    title: data.post.title,
    description: data.post.excerpt,
  };
}

async function PostContent({ params }: { params: Params }) {
  const { slug } = await params;
  const viewer = await getCurrentUser();
  const data = await getPublishedPostBySlug(slug, viewer?.id);
  if (!data) notFound();

  const item = data.post;
  const published = item.publishedAt ?? item.createdAt;

  return (
    <>
      <SingleBodyClass />
      <div id="main">
        <article className="post">
          <header>
            <div className="title">
              <h2>{item.title}</h2>
              <p>{item.excerpt}</p>
            </div>
            <div className="meta">
              <time className="published" dateTime={published.toISOString()}>
                {formatDate(published)}
              </time>
              <span className="author">
                <span className="name">{item.author.name}</span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.author.avatarUrl} alt="" />
              </span>
            </div>
          </header>

          {item.coverImageUrl ? (
            <span className="image featured">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.coverImageUrl} alt="" />
            </span>
          ) : null}

          <MarkdownContent
            content={item.content}
            templateValues={{
              author: item.author.name,
              category: item.category.name,
            }}
          />

          <footer>
            <ul className="stats">
              <li>{item.category.name}</li>
              <li>
                <LikeButton
                  postId={item.id}
                  slug={item.slug}
                  initialCount={item.likeCount}
                  initialLiked={data.likedByViewer}
                  isSignedIn={Boolean(viewer)}
                />
              </li>
              <li>
                <a href="#comments" className="icon solid fa-comment">
                  {data.comments.length}
                </a>
              </li>
            </ul>
          </footer>

          <CommentSection
            slug={item.slug}
            comments={data.comments}
            isSignedIn={Boolean(viewer)}
            viewerId={viewer?.id}
            viewerIsAdmin={viewer?.role === "admin"}
          />
        </article>
      </div>

      <section id="footer">
        <p className="copyright">
          &copy; {new Date().getFullYear()} FunnyBlog. Layout adapted from
          Future Imperfect by HTML5 UP.
        </p>
      </section>
    </>
  );
}

export default function PostPage({ params }: { params: Params }) {
  return (
    <Suspense
      fallback={
        <div id="main">
          <article className="post">
            <p>Loading post…</p>
          </article>
        </div>
      }
    >
      <PostContent params={params} />
    </Suspense>
  );
}
