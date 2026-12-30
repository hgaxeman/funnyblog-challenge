import { PageHeader } from "@/components/app/AppShell";
import { CategoryManager } from "@/components/admin/CategoryManager";
import { requireAdminUser } from "@/lib/authz";
import { listCategories } from "@/lib/queries";

// Auth-gated: the session/role check must resolve before this page can render.
export const instant = false;

export default async function AdminCategoriesPage() {
  await requireAdminUser("/admin/categories");
  const categories = await listCategories();

  return (
    <>
      <PageHeader
        title="Categories"
        description="Each post belongs to exactly one category. Renaming keeps the existing slug."
      />
      <CategoryManager
        categories={categories.map((item) => ({
          id: item.id,
          name: item.name,
          slug: item.slug,
          postCount: item.postCount,
        }))}
      />
    </>
  );
}
