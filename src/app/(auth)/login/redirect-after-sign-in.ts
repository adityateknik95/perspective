import { redirect } from "next/navigation";
import type { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/safe-redirect";

// Where to send someone who just signed in, shared by password and email-code
// sign-in so the two can't drift apart.
//
// If the user arrived at /login from a protected route, honour that
// destination. Otherwise pick a sensible default based on onboarding state.
// "/" counts as no preference, so it falls through to the onboarding-aware
// default below.
//
// Always redirects (which throws), so callers can treat it as the end of the
// action.
export async function redirectAfterSignIn(
  supabase: ReturnType<typeof createClient>,
  userId: string | undefined,
  next: unknown,
): Promise<never> {
  const safeNext = safeNextPath(next);
  const explicitNext = safeNext && safeNext !== "/" ? safeNext : null;

  if (explicitNext) redirect(explicitNext);

  if (userId) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("username, display_name, signature_lenses")
      .eq("id", userId)
      .maybeSingle();

    const onboarded =
      profile &&
      !!profile.display_name &&
      (profile.signature_lenses ?? []).length > 0;

    redirect(onboarded && profile ? `/${profile.username}` : "/onboarding");
  }

  redirect("/");
}
