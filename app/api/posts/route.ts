import { NextResponse } from "next/server";
import { getPublishedPosts } from "@/lib/queries";
import { parsePublicPage } from "@/lib/public-pagination";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const page = parsePublicPage(url.searchParams.get("page"));
  if (page === null) {
    return NextResponse.json({ error: "Invalid page." }, { status: 400 });
  }
  const perPageRaw = Number.parseInt(
    url.searchParams.get("perPage") ?? "5",
    10,
  );
  const perPage = Number.isFinite(perPageRaw)
    ? Math.min(20, Math.max(1, perPageRaw))
    : 5;
  const query = url.searchParams.get("q") ?? "";

  const feed = await getPublishedPosts({ page, perPage, query });

  return NextResponse.json({
    data: feed.posts.map((item) => ({
      id: item.id,
      slug: item.slug,
      title: item.title,
      excerpt: item.excerpt,
      coverImageUrl: item.coverImageUrl,
      publishedAt: item.publishedAt?.toISOString() ?? null,
      createdAt: item.createdAt.toISOString(),
      category: item.category,
      author: item.author,
      likeCount: item.likeCount,
      commentCount: item.commentCount,
    })),
    pagination: {
      page: feed.page,
      perPage: feed.perPage,
      total: feed.total,
      totalPages: feed.totalPages,
    },
  });
}
