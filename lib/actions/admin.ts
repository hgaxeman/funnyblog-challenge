"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "../db";
import { category } from "../db/schema";
import { requireAdminUser } from "../authz";
import { slugify } from "../blog-utils";

export interface CategoryFormState {
  error?: string;
  success?: string;
}

function refreshCategoryPaths() {
  revalidatePath("/admin/categories");
  revalidatePath("/admin");
  revalidatePath("/dashboard/posts/new");
  revalidatePath("/");
}

async function uniqueCategorySlug(name: string, excludeId?: number) {
  const base = slugify(name);
  let candidate = base;
  let suffix = 2;
  for (;;) {
    const rows = await db
      .select({ id: category.id })
      .from(category)
      .where(eq(category.slug, candidate))
      .limit(1);
    const existing = rows[0];
    if (!existing || existing.id === excludeId) return candidate;
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
}

export async function createCategory(
  _prevState: CategoryFormState | undefined,
  formData: FormData,
): Promise<CategoryFormState> {
  await requireAdminUser("/admin/categories");
  const name = String(formData.get("name") ?? "").trim();
  if (!name || name.length > 80) {
    return { error: "Category name must be 1–80 characters." };
  }

  const [existing] = await db
    .select({ id: category.id })
    .from(category)
    .where(eq(category.name, name))
    .limit(1);
  if (existing) return { error: "A category with that name already exists." };

  const slug = await uniqueCategorySlug(name);
  await db.insert(category).values({ name, slug });
  refreshCategoryPaths();
  return { success: `Category “${name}” created.` };
}

export async function updateCategory(
  categoryId: number,
  _prevState: CategoryFormState | undefined,
  formData: FormData,
): Promise<CategoryFormState> {
  await requireAdminUser("/admin/categories");
  const name = String(formData.get("name") ?? "").trim();
  if (!name || name.length > 80) {
    return { error: "Category name must be 1–80 characters." };
  }

  const [duplicate] = await db
    .select({ id: category.id })
    .from(category)
    .where(eq(category.name, name))
    .limit(1);
  if (duplicate && duplicate.id !== categoryId) {
    return { error: "A category with that name already exists." };
  }

  // Slugs stay stable on rename so existing links never break.
  await db
    .update(category)
    .set({ name, updatedAt: new Date() })
    .where(eq(category.id, categoryId));
  refreshCategoryPaths();
  return { success: `Category renamed to “${name}”.` };
}

export async function deleteCategory(
  _prevState: CategoryFormState | undefined,
  formData: FormData,
): Promise<CategoryFormState> {
  await requireAdminUser("/admin/categories");
  const categoryId = Number(formData.get("categoryId"));
  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return { error: "Invalid category." };
  }

  try {
    await db.delete(category).where(eq(category.id, categoryId));
  } catch {
    return {
      error:
        "This category still has posts. Move or delete those posts first.",
    };
  }

  refreshCategoryPaths();
  return { success: "Category deleted." };
}
