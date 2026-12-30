"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { changePassword, updateUser } from "@/lib/auth-client";

const inputClass =
  "mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-stone-900 shadow-sm outline-none focus:border-stone-900 focus:ring-2 focus:ring-stone-900/10";
const buttonClass =
  "rounded-lg bg-stone-900 px-4 py-2.5 font-semibold text-white shadow-sm transition hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-60";

export function ProfileForm({
  initialName,
  email,
  emailVerified,
  role,
  avatarUrl,
  memberSince,
}: {
  initialName: string;
  email: string;
  emailVerified: boolean;
  role: string;
  avatarUrl: string;
  memberSince: string;
}) {
  const router = useRouter();
  const [nameMessage, setNameMessage] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [namePending, setNamePending] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordPending, setPasswordPending] = useState(false);

  async function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNameError(null);
    setNameMessage(null);
    setNamePending(true);
    const form = new FormData(event.currentTarget);
    const result = await updateUser({
      name: String(form.get("name") ?? "").trim(),
    });
    setNamePending(false);
    if (result.error) {
      setNameError(result.error.message ?? "Could not update your name.");
      return;
    }
    setNameMessage("Display name updated.");
    router.refresh();
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setPasswordError(null);
    setPasswordMessage(null);
    setPasswordPending(true);
    const form = new FormData(formElement);
    const newPassword = String(form.get("newPassword") ?? "");
    if (newPassword !== String(form.get("confirmPassword") ?? "")) {
      setPasswordPending(false);
      setPasswordError("New passwords do not match.");
      return;
    }
    const result = await changePassword({
      currentPassword: String(form.get("currentPassword") ?? ""),
      newPassword,
    });
    setPasswordPending(false);
    if (result.error) {
      setPasswordError(result.error.message ?? "Could not change your password.");
      return;
    }
    setPasswordMessage("Password changed.");
    formElement.reset();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={avatarUrl}
            alt=""
            width={64}
            height={64}
            className="rounded-full"
          />
          <div>
            <p className="font-semibold">{initialName}</p>
            <p className="text-sm text-stone-500">{email}</p>
            <p className="text-xs text-stone-400">
              {role} · member since {memberSince} ·{" "}
              {emailVerified ? "email verified" : "email unverified"}
            </p>
          </div>
        </div>
        <p className="mb-4 text-xs text-stone-500">
          Your avatar comes from Gravatar, tied to your email address.
        </p>
        <form onSubmit={saveName} className="space-y-3">
          <div>
            <label htmlFor="name" className="text-sm font-medium text-stone-800">
              Display name
            </label>
            <input
              id="name"
              name="name"
              type="text"
              required
              maxLength={80}
              defaultValue={initialName}
              className={inputClass}
            />
          </div>
          {nameError ? (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {nameError}
            </p>
          ) : null}
          {nameMessage ? (
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              {nameMessage}
            </p>
          ) : null}
          <button type="submit" disabled={namePending} className={buttonClass}>
            {namePending ? "Saving…" : "Save name"}
          </button>
        </form>
      </section>

      <section className="rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold">Change password</h2>
        <form onSubmit={savePassword} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="currentPassword"
              className="text-sm font-medium text-stone-800"
            >
              Current password
            </label>
            <input
              id="currentPassword"
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              required
              className={inputClass}
            />
          </div>
          <div>
            <label
              htmlFor="newPassword"
              className="text-sm font-medium text-stone-800"
            >
              New password
            </label>
            <input
              id="newPassword"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              className={inputClass}
            />
          </div>
          <div>
            <label
              htmlFor="confirmPassword"
              className="text-sm font-medium text-stone-800"
            >
              Confirm new password
            </label>
            <input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              className={inputClass}
            />
          </div>
          {passwordError ? (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {passwordError}
            </p>
          ) : null}
          {passwordMessage ? (
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              {passwordMessage}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={passwordPending}
            className={buttonClass}
          >
            {passwordPending ? "Changing…" : "Change password"}
          </button>
        </form>
      </section>
    </div>
  );
}
