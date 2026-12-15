import type { Metadata } from "next";
import { fraunces, newsreader, jetbrainsMono } from "@/lib/fonts";
import { ThemeScript } from "@/components/theme/theme-script";
import "./globals.css";

export const metadata: Metadata = {
  // Absolute base for og:image, canonical and sitemap URLs. Falls back to
  // localhost only so `next build` works without the variable; at runtime
  // env validation requires it.
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: {
    default: "Perspective",
    template: "%s · Perspective",
  },
  description: "A place for how you saw it, not how you rated it.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${newsreader.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Runs synchronously before paint to set data-theme="dark" when
            the persisted preference (or OS, when no preference) is dark.
            suppressHydrationWarning above lets React tolerate the resulting
            attribute mismatch — we WANT the script to mutate <html>. */}
        <ThemeScript />
      </head>
      <body className="min-h-screen bg-cream font-body text-ink antialiased">
        {/* First tab stop on every page (WCAG 2.4.1). Hidden until focused;
            every layout's <main> carries id="main-content". */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-ink focus:px-4 focus:py-3 focus:font-mono focus:text-meta-sm focus:uppercase focus:text-cream"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
