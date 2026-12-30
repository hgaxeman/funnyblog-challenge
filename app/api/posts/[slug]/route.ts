import { NextResponse } from "next/server";
import { getPublishedPostBySlug } from "@/lib/queries";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const data = await getPublishedPostBySlug(slug);
  if (!data) {
    return NextResponse.json({ error: "Post not found." }, { status: 404 });
  }

  const item = data.post;
  return NextResponse.json({
    data: {
      id: item.id,
      slug: item.slug,
      title: item.title,
      excerpt: item.excerpt,
      content: item.content,
      coverImageUrl: item.coverImageUrl,
      publishedAt: item.publishedAt?.toISOString() ?? null,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
      category: item.category,
      author: item.author,
      likeCount: item.likeCount,
      commentCount: data.comments.length,
      comments: data.comments.map((itemComment) => ({
        id: itemComment.id,
        body: itemComment.body,
        createdAt: itemComment.createdAt.toISOString(),
        author: itemComment.author,
      })),
    },
  });
}
