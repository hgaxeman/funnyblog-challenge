import { Suspense } from "react";
import { ResetPasswordForm } from "@/components/auth/AuthForms";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function ResetContent({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : undefined;
  return <ResetPasswordForm token={token} />;
}

export default function ResetPasswordPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-stone-500">Loading…</p>}>
      <ResetContent searchParams={searchParams} />
    </Suspense>
  );
}
