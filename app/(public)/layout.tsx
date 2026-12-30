import "../globals.css";
import "../../template/assets/css/main.css";
import { PublicShell } from "@/components/public/PublicShell";
import { rootMetadata } from "@/lib/root-metadata";

export const metadata = rootMetadata;

/**
 * Separate root layout from `(app)` on purpose: the template CSS styles bare
 * elements globally, and Next.js keeps stylesheets loaded across client-side
 * navigation. Crossing root layouts forces a full page load, so it can't leak.
 */
export default function PublicRootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <PublicShell>{children}</PublicShell>
      </body>
    </html>
  );
}
