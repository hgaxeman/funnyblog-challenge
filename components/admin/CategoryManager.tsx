"use client";

import { useActionState } from "react";
import {
  createCategory,
  deleteCategory,
  updateCategory,
  type CategoryFormState,
} from "@/lib/actions/admin";
import { ConfirmButton } from "@/components/app/ConfirmButton";

export interface CategoryRowData {
  id: number;
  name: string;
  slug: string;
  postCount: number;
}

const inputClass =
  "rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 shadow-sm outline-none focus:border-stone-900 focus:ring-2 focus:ring-stone-900/10";
const primaryClass =
  "rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-stone-700 disabled:opacity-60";
const secondaryClass =
  "rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-semibold text-stone-800 transition hover:bg-stone-100";
const dangerClass =
  "rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50";

function CategoryRow({ item }: { item: CategoryRowData }) {
  const [updateState, updateAction, updatePending] = useActionState<
    CategoryFormState,
    FormData
  >(async (prev, formData) => updateCategory(item.id, prev, formData), {});
  const [deleteState, deleteAction, deletePending] = useActionState<
    CategoryFormState,
    FormData
  >(deleteCategory, {});

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-bold text-stone-900">{item.name}</p>
          <p className="text-xs text-stone-500">
            /{item.slug} · {item.postCount}{" "}
            {item.postCount === 1 ? "post" : "posts"}
          </p>
        </div>
      </div>

      {updateState.error || deleteState.error ? (
        <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {updateState.error ?? deleteState.error}
        </p>
      ) : null}
      {updateState.success ? (
        <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {updateState.success}
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-2">
        <form action={updateAction} className="flex flex-wrap gap-2">
          <input
            type="text"
            name="name"
            defaultValue={item.name}
            required
            maxLength={80}
            aria-label={`Rename ${item.name}`}
            className={inputClass}
          />
          <button type="submit" disabled={updatePending} className={secondaryClass}>
            Rename
          </button>
        </form>

        <form action={deleteAction}>
          <input type="hidden" name="categoryId" value={item.id} />
          <ConfirmButton
            confirmMessage={`Delete the “${item.name}” category? Posts in it must be moved or deleted first.`}
            className={`${dangerClass} disabled:opacity-60`}
          >
            {deletePending ? "Deleting…" : "Delete"}
          </ConfirmButton>
        </form>
      </div>
    </div>
  );
}

export function CategoryManager({ categories }: { categories: CategoryRowData[] }) {
  const [createState, createAction, createPending] = useActionState<
    CategoryFormState,
    FormData
  >(createCategory, {});

  return (
    <div className="space-y-6">
      <form
        action={createAction}
        className="flex flex-wrap items-end gap-3 rounded-xl border border-stone-200 bg-white p-5 shadow-sm"
      >
        <div className="min-w-56 flex-1">
          <label htmlFor="new-category" className="text-sm font-medium text-stone-800">
            New category name
          </label>
          <input
            id="new-category"
            name="name"
            type="text"
            required
            maxLength={80}
            placeholder="e.g. Humor"
            className={`${inputClass} mt-1 w-full`}
          />
        </div>
        <button type="submit" disabled={createPending} className={primaryClass}>
          {createPending ? "Creating…" : "Create category"}
        </button>
        {createState.error ? (
          <p className="w-full rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {createState.error}
          </p>
        ) : null}
        {createState.success ? (
          <p className="w-full rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {createState.success}
          </p>
        ) : null}
      </form>

      {categories.length === 0 ? (
        <p className="rounded-xl border border-dashed border-stone-300 bg-white px-6 py-10 text-center text-sm text-stone-500">
          No categories yet. Create the first one above.
        </p>
      ) : (
        <div className="space-y-3">
          {categories.map((item) => (
            <CategoryRow key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
