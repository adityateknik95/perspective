import type { Metadata } from "next";

// The signup page is a client component and can't export metadata itself.
// Without this its tab read just "Perspective", unlike "Sign in · Perspective".
export const metadata: Metadata = { title: "Start writing" };

export default function SignupLayout({ children }: { children: React.ReactNode }) {
  return children;
}
