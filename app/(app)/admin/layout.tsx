import { Suspense, type ReactNode } from "react";
import { AppShell } from "@/components/app/AppShell";
import { requireAdminUser } from "@/lib/authz";

// The session/role check (and possible redirect) must resolve before any
// admin UI can render, so navigations into this segment are allowed to wait
// for the server instead of showing an instant shell.
export const instant = false;

async function AdminLayoutContent({ children }: { children: ReactNode }) {
  const user = await requireAdminUser("/admin");
  return (
    <AppShell user={user} variant="admin">
      {children}
    </AppShell>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center text-stone-500">
          Loading admin…
        </main>
      }
    >
      <AdminLayoutContent>{children}</AdminLayoutContent>
    </Suspense>
  );
}
