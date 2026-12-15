import Link from "next/link";
import { Search } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Logo } from "@/components/ui/logo";
import { buttonClassName } from "@/components/ui/button";
import { NotificationsBell } from "@/components/notifications/bell";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { AvatarMenu } from "./avatar-menu";

// Server component — reads the session from cookies on every render. The
// avatar menu is split out as its own client component for interactivity.
export async function AppHeader() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let profile: {
    username: string;
    display_name: string;
    avatar_url: string | null;
  } | null = null;

  if (user) {
    const { data } = await supabase
      .from("profiles")
      .select("username, display_name, avatar_url")
      .eq("id", user.id)
      .maybeSingle();
    profile = data ?? null;
  }

  return (
    <header className="border-b border-rule bg-cream">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:gap-6 sm:px-6">
        <Link
          href="/"
          className="min-w-0 truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-wine focus-visible:ring-offset-2 focus-visible:ring-offset-cream"
        >
          <Logo className="text-reading-lg sm:text-display-sm" />
        </Link>

        <nav className="flex shrink-0 items-center gap-2 sm:gap-3">
          {/* Signed out on a phone, only Sign in and the primary CTA fit next
              to the logo (at 320px the logo was squeezed to nothing). Search
              and the theme toggle return at sm; signed in, they always show.
              Under 360px Sign in goes too — the signup page links to it. */}
          <Link
            href="/search"
            aria-label="Find people"
            title="Find people"
            className={`${profile ? "inline-flex" : "hidden sm:inline-flex"} h-9 w-9 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-cream-deep hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-wine focus-visible:ring-offset-2 focus-visible:ring-offset-cream`}
          >
            <Search size={18} strokeWidth={1.75} aria-hidden />
          </Link>
          <div className={profile ? "contents" : "hidden sm:contents"}>
            <ThemeToggle />
          </div>
          {profile ? (
            <>
              <NotificationsBell />
              <AvatarMenu
                username={profile.username}
                displayName={profile.display_name}
                avatarUrl={profile.avatar_url}
              />
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden whitespace-nowrap font-mono text-meta-sm uppercase text-ink-soft underline-offset-4 hover:text-ink hover:underline min-[360px]:inline"
              >
                Sign in
              </Link>
              <Link
                href="/signup"
                className={buttonClassName("primary", "sm", "whitespace-nowrap")}
              >
                Start writing
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
