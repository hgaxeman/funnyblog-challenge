import { PageHeader } from "@/components/app/AppShell";
import { AdminUsers } from "@/components/admin/AdminUsers";
import { requireAdminUser } from "@/lib/authz";
import { listUsers } from "@/lib/queries";
import { formatDate, gravatarUrl } from "@/lib/site";

// Auth-gated: the session/role check must resolve before this page can render.
export const instant = false;

export default async function AdminUsersPage() {
  const currentUser = await requireAdminUser("/admin/users");
  const users = await listUsers();

  return (
    <>
      <PageHeader
        title="Users"
        description="View account roles and status."
      />
      <AdminUsers
        currentUserId={currentUser.id}
        users={users.map((row) => ({
          id: row.id,
          name: row.name,
          email: row.email,
          emailVerified: row.emailVerified,
          role: row.role ?? "user",
          banned: row.banned ?? false,
          banReason: row.banReason,
          avatarUrl: gravatarUrl(row.email, 72),
          createdAt: formatDate(row.createdAt),
        }))}
      />
    </>
  );
}
