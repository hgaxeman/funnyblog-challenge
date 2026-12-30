import { Suspense } from "react";
import { LoginForm } from "@/components/auth/AuthForms";
import { isSafeInternalPath } from "@/lib/blog-utils";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function LoginContent({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : null;
  return <LoginForm callbackURL={isSafeInternalPath(next)} />;
}

export default function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<p className="text-sm text-stone-500">Loading…</p>}>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}
