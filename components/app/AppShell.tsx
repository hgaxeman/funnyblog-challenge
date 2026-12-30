import Link from "next/link";
import type { ReactNode } from "react";
import { gravatarUrl } from "@/lib/site";
import type { CurrentUser } from "@/lib/authz";
import { SignOutButton } from "./SignOutButton";

const dashboardLinks = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/posts", label: "My posts" },
  { href: "/dashboard/posts/new", label: "New post" },
  { href: "/dashboard/comments", label: "My comments" },
  { href: "/dashboard/profile", label: "Profile" },
];

const adminLinks = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/posts", label: "Posts" },
  { href: "/dashboard/posts/new", label: "New post" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/comments", label: "Comments" },
];

export function AppShell({
  user,
  variant,
  children,
}: {
  user: CurrentUser;
  variant: "dashboard" | "admin";
  children: ReactNode;
}) {
  const links = variant === "admin" ? adminLinks : dashboardLinks;

  return (
    <div
      className="app-shell min-h-screen bg-stone-100 text-stone-900"
      data-theme={user.preferences.theme}
      data-density={user.preferences.density}
    >
      <header className="sticky top-0 z-10 border-b border-stone-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
          <Link href="/" className="text-lg font-black tracking-tight">
            FunnyBlog
          </Link>
          <nav className="flex flex-wrap items-center gap-1 text-sm">
            {links.map((link) => (
              <Link
                key={link.href + link.label}
                href={link.href}
                className="rounded-md px-2.5 py-1.5 text-stone-600 transition hover:bg-stone-100 hover:text-stone-900"
              >
                {link.label}
              </Link>
            ))}
            {variant === "dashboard" && user.role === "admin" ? (
              <Link
                href="/admin"
                className="rounded-md px-2.5 py-1.5 font-semibold text-stone-900 transition hover:bg-stone-100"
              >
                Admin
              </Link>
            ) : null}
            {variant === "admin" ? (
              <Link
                href="/dashboard"
                className="rounded-md px-2.5 py-1.5 text-stone-600 transition hover:bg-stone-100 hover:text-stone-900"
              >
                My dashboard
              </Link>
            ) : null}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={gravatarUrl(user.email, 64)}
              alt=""
              width={32}
              height={32}
              className="rounded-full"
            />
            <div className="hidden text-left leading-tight sm:block">
              <p className="text-sm font-semibold">{user.name}</p>
              <p className="text-xs text-stone-500">{user.role}</p>
            </div>
            <SignOutButton className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm font-semibold text-stone-800 transition hover:bg-stone-100 disabled:opacity-60" />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        {children}
      </main>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 text-sm text-stone-500">{description}</p>
        ) : null}
      </div>
      {children}
    </div>
  );
}
