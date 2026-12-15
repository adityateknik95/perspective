import type { Metadata } from "next";

// Client page; metadata lives here so the tab doesn't read just "Perspective".
export const metadata: Metadata = { title: "Reset your password" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
