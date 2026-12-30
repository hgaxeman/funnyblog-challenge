import "server-only";
import {
  and,
  count,
  desc,
  eq,
  ilike,
  inArray,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { db } from "./db";
import {
  category,
  comment,
  post,
  postLike,
  user,
  type PostStatus,
} from "./db/schema";
import { escapeLikePattern, excerptFromMarkdown } from "./blog-utils";
import { gravatarUrl } from "./site";

export interface AuthorSummary {
  id: string;
  name: string;
  avatarUrl: string;
}

export interface CategorySummary {
  id: number;
  name: string;
  slug: string;
}

export interface PublishedPostListItem {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  coverImageUrl: string | null;
  publishedAt: Date | null;
  createdAt: Date;
  category: CategorySummary;
  author: AuthorSummary;
  likeCount: number;
  commentCount: number;
}

export interface PublishedPostDetail extends PublishedPostListItem {
  content: string;
  updatedAt: Date;
}

export interface PostRow {
  id: number;
  slug: string;
  title: string;
  content: string;
  coverImageUrl: string | null;
  categoryId: number;
  authorId: string;
  status: PostStatus;
  rejectionReason: string | null;
  slugLocked: boolean;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  categoryName: string;
  authorName: string;
  likeCount: number;
  commentCount: number;
}

export interface CommentRow {
  id: number;
  body: string;
  createdAt: Date;
  updatedAt: Date;
  author: AuthorSummary;
  postId: number;
  postTitle: string;
  postSlug: string;
  postStatus: PostStatus;
}

async function getCounts(postIds: number[]) {
  const likes = new Map<number, number>();
  const comments = new Map<number, number>();
  if (postIds.length === 0) return { likes, comments };

  const [likeRows, commentRows] = await Promise.all([
    db
      .select({ postId: postLike.postId, value: count().mapWith(Number) })
      .from(postLike)
      .where(inArray(postLike.postId, postIds))
      .groupBy(postLike.postId),
    db
      .select({ postId: comment.postId, value: count().mapWith(Number) })
      .from(comment)
      .where(inArray(comment.postId, postIds))
      .groupBy(comment.postId),
  ]);

  for (const row of likeRows) likes.set(row.postId, row.value);
  for (const row of commentRows) comments.set(row.postId, row.value);
  return { likes, comments };
}

interface BaseRow {
  id: number;
  slug: string;
  title: string;
  content: string;
  coverImageUrl: string | null;
  status: PostStatus;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  authorId: string;
  authorName: string;
  authorEmail: string;
}

function baseSelect() {
  return db
    .select({
      id: post.id,
      slug: post.slug,
      title: post.title,
      content: post.content,
      coverImageUrl: post.coverImageUrl,
      status: post.status,
      publishedAt: post.publishedAt,
      createdAt: post.createdAt,
      updatedAt: post.updatedAt,
      categoryId: post.categoryId,
      categoryName: category.name,
      categorySlug: category.slug,
      authorId: post.authorId,
      authorName: user.name,
      authorEmail: user.email,
    })
    .from(post)
    .innerJoin(category, eq(post.categoryId, category.id))
    .innerJoin(user, eq(post.authorId, user.id));
}

function toListItem(
  row: BaseRow,
  counts: { likes: Map<number, number>; comments: Map<number, number> },
): PublishedPostListItem {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: excerptFromMarkdown(row.content),
    coverImageUrl: row.coverImageUrl,
    publishedAt: row.publishedAt,
    createdAt: row.createdAt,
    category: {
      id: row.categoryId,
      name: row.categoryName,
      slug: row.categorySlug,
    },
    author: {
      id: row.authorId,
      name: row.authorName,
      avatarUrl: gravatarUrl(row.authorEmail, 96),
    },
    likeCount: counts.likes.get(row.id) ?? 0,
    commentCount: counts.comments.get(row.id) ?? 0,
  };
}

export async function getPublishedPosts(options: {
  page?: number;
  perPage?: number;
  query?: string;
}): Promise<{
  posts: PublishedPostListItem[];
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
  query: string;
}> {
  const page = Math.max(1, options.page ?? 1);
  const perPage = options.perPage ?? 5;
  const query = options.query?.trim() ?? "";

  const conditions: SQL[] = [eq(post.status, "published")];
  if (query) {
    const pattern = `%${escapeLikePattern(query)}%`;
    const search = or(
      sql<boolean>`${post.title} ILIKE ${pattern}`,
      ilike(post.content, pattern),
      ilike(category.name, pattern),
      ilike(user.name, pattern),
    );
    if (search) conditions.push(search);
  }
  const where = and(...conditions);

  const [rows, totalRows] = await Promise.all([
    baseSelect()
      .where(where)
      .orderBy(desc(post.publishedAt), desc(post.createdAt))
      .limit(perPage)
      .offset((page - 1) * perPage),
    db
      .select({ value: count().mapWith(Number) })
      .from(post)
      .innerJoin(category, eq(post.categoryId, category.id))
      .innerJoin(user, eq(post.authorId, user.id))
      .where(where),
  ]);

  const total = totalRows[0]?.value ?? 0;
  const counts = await getCounts(rows.map((row) => row.id));

  return {
    posts: rows.map((row) => toListItem(row, counts)),
    page,
    perPage,
    total,
    totalPages: Math.max(1, Math.ceil(total / perPage)),
    query,
  };
}

export async function getRecentPublishedPosts(
  limit: number,
): Promise<PublishedPostListItem[]> {
  const rows = await baseSelect()
    .where(eq(post.status, "published"))
    .orderBy(desc(post.publishedAt), desc(post.createdAt))
    .limit(limit);
  const counts = await getCounts(rows.map((row) => row.id));
  return rows.map((row) => toListItem(row, counts));
}

export async function getPublishedPostBySlug(
  slug: string,
  viewerId?: string,
): Promise<{
  post: PublishedPostDetail;
  comments: CommentRow[];
  likedByViewer: boolean;
} | null> {
  const rows = await baseSelect()
    .where(and(eq(post.slug, slug), eq(post.status, "published")))
    .limit(1);
  const row = rows[0];
  if (!row) return null;

  const counts = await getCounts([row.id]);

  const commentRows = await db
    .select({
      id: comment.id,
      body: comment.body,
      createdAt: comment.createdAt,
      updatedAt: comment.updatedAt,
      authorId: user.id,
      authorName: user.name,
      authorEmail: user.email,
      postId: post.id,
      postTitle: post.title,
      postSlug: post.slug,
      postStatus: post.status,
    })
    .from(comment)
    .innerJoin(user, eq(comment.authorId, user.id))
    .innerJoin(post, eq(comment.postId, post.id))
    .where(eq(comment.postId, row.id))
    .orderBy(comment.createdAt);

  let likedByViewer = false;
  if (viewerId) {
    const likes = await db
      .select({ id: postLike.id })
      .from(postLike)
      .where(
        and(eq(postLike.postId, row.id), eq(postLike.userId, viewerId)),
      )
      .limit(1);
    likedByViewer = likes.length > 0;
  }

  return {
    post: { ...toListItem(row, counts), content: row.content, updatedAt: row.updatedAt },
    comments: commentRows.map((c) => ({
      id: c.id,
      body: c.body,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      author: {
        id: c.authorId,
        name: c.authorName,
        avatarUrl: gravatarUrl(c.authorEmail, 96),
      },
      postId: c.postId,
      postTitle: c.postTitle,
      postSlug: c.postSlug,
      postStatus: c.postStatus,
    })),
    likedByViewer,
  };
}

export async function getPostById(id: number): Promise<PostRow | null> {
  const rows = await baseSelect().where(eq(post.id, id)).limit(1);
  const row = rows[0];
  if (!row) return null;
  const counts = await getCounts([row.id]);
  const full = await db
    .select({
      rejectionReason: post.rejectionReason,
      slugLocked: post.slugLocked,
    })
    .from(post)
    .where(eq(post.id, id))
    .limit(1);
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    content: row.content,
    coverImageUrl: row.coverImageUrl,
    categoryId: row.categoryId,
    authorId: row.authorId,
    status: row.status,
    rejectionReason: full[0]?.rejectionReason ?? null,
    slugLocked: full[0]?.slugLocked ?? false,
    publishedAt: row.publishedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    categoryName: row.categoryName,
    authorName: row.authorName,
    likeCount: counts.likes.get(row.id) ?? 0,
    commentCount: counts.comments.get(row.id) ?? 0,
  };
}

export async function listPostsForDashboard(
  userId: string,
): Promise<PostRow[]> {
  const rows = await baseSelect()
    .where(eq(post.authorId, userId))
    .orderBy(desc(post.updatedAt));
  const counts = await getCounts(rows.map((row) => row.id));
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    content: row.content,
    coverImageUrl: row.coverImageUrl,
    categoryId: row.categoryId,
    authorId: row.authorId,
    status: row.status,
    rejectionReason: null,
    slugLocked: row.publishedAt != null,
    publishedAt: row.publishedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    categoryName: row.categoryName,
    authorName: row.authorName,
    likeCount: counts.likes.get(row.id) ?? 0,
    commentCount: counts.comments.get(row.id) ?? 0,
  }));
}

export async function listAllPosts(
  status?: PostStatus,
): Promise<PostRow[]> {
  const query = baseSelect().orderBy(desc(post.updatedAt));
  const rows = status
    ? await query.where(eq(post.status, status))
    : await query;
  const counts = await getCounts(rows.map((row) => row.id));
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    content: row.content,
    coverImageUrl: row.coverImageUrl,
    categoryId: row.categoryId,
    authorId: row.authorId,
    status: row.status,
    rejectionReason: null,
    slugLocked: row.publishedAt != null,
    publishedAt: row.publishedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    categoryName: row.categoryName,
    authorName: row.authorName,
    likeCount: counts.likes.get(row.id) ?? 0,
    commentCount: counts.comments.get(row.id) ?? 0,
  }));
}

export async function listCategories() {
  const rows = await db
    .select({
      id: category.id,
      name: category.name,
      slug: category.slug,
      createdAt: category.createdAt,
      postCount: count(post.id).mapWith(Number),
    })
    .from(category)
    .leftJoin(post, eq(post.categoryId, category.id))
    .groupBy(category.id, category.name, category.slug, category.createdAt)
    .orderBy(category.name);
  return rows;
}

export async function listUsers() {
  return db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      image: user.image,
      role: user.role,
      banned: user.banned,
      banReason: user.banReason,
      banExpires: user.banExpires,
      createdAt: user.createdAt,
    })
    .from(user)
    .orderBy(desc(user.createdAt));
}

export async function listComments(options: {
  authorId?: string;
  limit?: number;
}): Promise<CommentRow[]> {
  const rows = await db
    .select({
      id: comment.id,
      body: comment.body,
      createdAt: comment.createdAt,
      updatedAt: comment.updatedAt,
      authorId: user.id,
      authorName: user.name,
      authorEmail: user.email,
      postId: post.id,
      postTitle: post.title,
      postSlug: post.slug,
      postStatus: post.status,
    })
    .from(comment)
    .innerJoin(user, eq(comment.authorId, user.id))
    .innerJoin(post, eq(comment.postId, post.id))
    .where(options.authorId ? eq(comment.authorId, options.authorId) : undefined)
    .orderBy(desc(comment.createdAt))
    .limit(options.limit ?? 100);

  return rows.map((c) => ({
    id: c.id,
    body: c.body,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    author: {
      id: c.authorId,
      name: c.authorName,
      avatarUrl: gravatarUrl(c.authorEmail, 96),
    },
    postId: c.postId,
    postTitle: c.postTitle,
    postSlug: c.postSlug,
    postStatus: c.postStatus,
  }));
}

export async function getDashboardStats(userId: string) {
  const rows = await db
    .select({ status: post.status, value: count().mapWith(Number) })
    .from(post)
    .where(eq(post.authorId, userId))
    .groupBy(post.status);

  const stats: Record<PostStatus, number> = {
    draft: 0,
    pending: 0,
    published: 0,
    rejected: 0,
  };
  for (const row of rows) stats[row.status] = row.value;

  const myComments = await db
    .select({ value: count().mapWith(Number) })
    .from(comment)
    .where(eq(comment.authorId, userId));

  return { ...stats, comments: myComments[0]?.value ?? 0 };
}

export async function getAdminStats() {
  const [statusRows, userRows, commentRows] = await Promise.all([
    db
      .select({ status: post.status, value: count().mapWith(Number) })
      .from(post)
      .groupBy(post.status),
    db.select({ value: count().mapWith(Number) }).from(user),
    db.select({ value: count().mapWith(Number) }).from(comment),
  ]);

  const stats: Record<PostStatus, number> = {
    draft: 0,
    pending: 0,
    published: 0,
    rejected: 0,
  };
  for (const row of statusRows) stats[row.status] = row.value;

  return {
    ...stats,
    users: userRows[0]?.value ?? 0,
    comments: commentRows[0]?.value ?? 0,
  };
}
