import { Suspense, type ReactNode } from "react";
import { AppShell } from "@/components/app/AppShell";
import { requireUser } from "@/lib/authz";

// The session check (and possible redirect to /login) must resolve before
// any dashboard UI can render, so navigations into this segment are allowed
// to wait for the server instead of showing an instant shell.
export const instant = false;

async function DashboardLayoutContent({ children }: { children: ReactNode }) {
  const user = await requireUser("/dashboard");
  return (
    <AppShell user={user} variant="dashboard">
      {children}
    </AppShell>
  );
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center text-stone-500">
          Loading your dashboard…
        </main>
      }
    >
      <DashboardLayoutContent>{children}</DashboardLayoutContent>
    </Suspense>
  );
}
