import "../globals.css";
import { rootMetadata } from "@/lib/root-metadata";

export const metadata = rootMetadata;

/** Tailwind-only root layout; see `(public)/layout.tsx` for why it's separate. */
export default function AppRootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
