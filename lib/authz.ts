import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "./auth";
import { db } from "./db";
import { user as userTable } from "./db/schema";
import { resolveViewerSettings, type ViewerPreferences } from "./preferences";

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  role: string;
  banned: boolean;
  createdAt: Date;
  preferences: ViewerPreferences;
  canAccessAdmin: boolean;
}

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  await connection();
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session?.user) return null;

  const user = session.user as {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    image?: string | null;
    role?: string | null;
    banned?: boolean | null;
    createdAt?: string | Date;
  };

  let storedPreferences: string | null = null;
  try {
    const [row] = await db
      .select({ preferences: userTable.preferences })
      .from(userTable)
      .where(eq(userTable.id, user.id))
      .limit(1);
    storedPreferences = row?.preferences ?? null;
  } catch {
    storedPreferences = null;
  }
  const { preferences, defaults } = resolveViewerSettings(storedPreferences);

  const capabilities: Record<string, boolean> = Object.create(defaults);
  if ((user.role ?? "user") === "admin") {
    capabilities.canAccessAdmin = true;
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    image: user.image ?? null,
    role: user.role ?? "user",
    banned: user.banned ?? false,
    createdAt: user.createdAt ? new Date(user.createdAt) : new Date(),
    preferences,
    canAccessAdmin: capabilities.canAccessAdmin ?? false,
  };
});

export async function requireUser(next = "/dashboard"): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(next)}`);
  }
  return user;
}

export async function requireAdminUser(
  next = "/admin",
): Promise<CurrentUser> {
  const user = await requireUser(next);
  if (!user.canAccessAdmin) {
    redirect("/dashboard");
  }
  return user;
}
