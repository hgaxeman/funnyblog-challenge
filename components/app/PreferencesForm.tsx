"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { ViewerPreferences } from "@/lib/preferences";

export function PreferencesForm({ initialPreferences }: { initialPreferences: ViewerPreferences }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function savePreferences(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setError(null);
    setPending(true);

    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          theme: form.get("theme"),
          density: form.get("density"),
        }),
      });
      if (!response.ok) {
        const result = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(result?.error || "Could not save preferences.");
      }
      setMessage("Preferences saved.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save preferences.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="mt-6 rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-bold">Preferences</h2>
      <form onSubmit={savePreferences} className="mt-4 flex flex-wrap items-end gap-4">
        <div className="min-w-44 flex-1">
          <label htmlFor="theme" className="text-sm font-medium text-stone-800">Theme</label>
          <select id="theme" name="theme" defaultValue={initialPreferences.theme} className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-stone-900 shadow-sm outline-none focus:border-stone-900 focus:ring-2 focus:ring-stone-900/10">
            <option value="stone">Stone</option>
            <option value="night">Night</option>
            <option value="sepia">Sepia</option>
          </select>
        </div>
        <div className="min-w-44 flex-1">
          <label htmlFor="density" className="text-sm font-medium text-stone-800">Density</label>
          <select id="density" name="density" defaultValue={initialPreferences.density} className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-stone-900 shadow-sm outline-none focus:border-stone-900 focus:ring-2 focus:ring-stone-900/10">
            <option value="comfortable">Comfortable</option>
            <option value="compact">Compact</option>
          </select>
        </div>
        <button type="submit" disabled={pending} className="rounded-lg bg-stone-900 px-4 py-2.5 font-semibold text-white shadow-sm transition hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-60">
          {pending ? "Saving…" : "Save preferences"}
        </button>
      </form>
      {error ? <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
      {message ? <p role="status" className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{message}</p> : null}
    </section>
  );
}
