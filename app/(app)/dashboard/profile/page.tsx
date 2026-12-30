import { PageHeader } from "@/components/app/AppShell";
import { ProfileForm } from "@/components/app/ProfileForm";
import { PreferencesForm } from "@/components/app/PreferencesForm";
import { requireUser } from "@/lib/authz";
import { formatDate, gravatarUrl } from "@/lib/site";

// Auth-gated: the session check must resolve before this page can render.
export const instant = false;

export default async function ProfilePage() {
  const user = await requireUser("/dashboard/profile");

  return (
    <>
      <PageHeader
        title="Profile"
        description="Your display name appears next to your posts and comments."
      />
      <ProfileForm
        initialName={user.name}
        email={user.email}
        emailVerified={user.emailVerified}
        role={user.role}
        avatarUrl={gravatarUrl(user.email, 128)}
        memberSince={formatDate(user.createdAt)}
      />
      <PreferencesForm initialPreferences={user.preferences} />
    </>
  );
}
