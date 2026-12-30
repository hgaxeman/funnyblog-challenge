import { Suspense } from "react";
import Link from "next/link";
import {
  getPublishedPosts,
  getRecentPublishedPosts,
} from "@/lib/queries";
import { PostCard } from "@/components/public/PostCard";
import { Sidebar } from "@/components/public/Sidebar";
import { parsePublicPage } from "@/lib/public-pagination";
import { searchHeadingHtml } from "@/lib/search-heading";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function pageHref(page: number, query: string) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/?${qs}` : "/";
}

async function HomeContent({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const rawQuery = params.q;
  const query = typeof rawQuery === "string" ? rawQuery : "";
  const rawPage = params.page;
  const page = parsePublicPage(typeof rawPage === "string" ? rawPage : null) ?? 1;

  const [feed, recent] = await Promise.all([
    getPublishedPosts({ page, perPage: 5, query }),
    getRecentPublishedPosts(9),
  ]);

  return (
    <>
      <div id="main">
        {query ? (
          <article className="post">
            <header>
              <div className="title">
                <h2 dangerouslySetInnerHTML={{ __html: searchHeadingHtml(query) }} />
                <p>
                  {feed.total} published {feed.total === 1 ? "post" : "posts"}{" "}
                  found
                </p>
              </div>
            </header>
          </article>
        ) : null}

        {feed.posts.length > 0 ? (
          feed.posts.map((item) => <PostCard key={item.id} post={item} />)
        ) : (
          <article className="post">
            <header>
              <div className="title">
                <h2>No posts yet</h2>
                <p>
                  {query
                    ? "Try a different search term."
                    : "The first story is still being written."}
                </p>
              </div>
            </header>
            <p>
              {query
                ? "Search matches titles, post text, categories and author names."
                : "When a post is approved by an admin, it will appear here."}
            </p>
            <footer>
              <ul className="actions">
                <li>
                  <Link href="/register" className="button large">
                    Register to write
                  </Link>
                </li>
              </ul>
            </footer>
          </article>
        )}

        {feed.totalPages > 1 ? (
          <ul className="actions pagination">
            <li>
              {feed.page > 1 ? (
                <Link
                  href={pageHref(feed.page - 1, query)}
                  className="button large previous"
                >
                  Previous Page
                </Link>
              ) : (
                <span className="button large previous disabled">
                  Previous Page
                </span>
              )}
            </li>
            <li>
              {feed.page < feed.totalPages ? (
                <Link
                  href={pageHref(feed.page + 1, query)}
                  className="button large next"
                >
                  Next Page
                </Link>
              ) : (
                <span className="button large next disabled">Next Page</span>
              )}
            </li>
          </ul>
        ) : null}
      </div>

      <Sidebar recentPosts={recent} />
    </>
  );
}

export default function HomePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense
      fallback={
        <div id="main">
          <article className="post">
            <p>Loading stories…</p>
          </article>
        </div>
      }
    >
      <HomeContent searchParams={searchParams} />
    </Suspense>
  );
}
