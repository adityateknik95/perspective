"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit, rateLimitMessage } from "@/lib/rate-limit";
import { reportError } from "@/lib/monitoring";
import type { ActionResult } from "@/lib/action-result";

// Each call revokes every session, so there's no reason to allow many.
const RATE_SIGN_OUT_ALL = { max: 5, windowMs: 60 * 60_000 };

// Sign the user out on every device, this one included.
//
// scope "global" revokes all of the user's refresh tokens on the auth server.
// Other devices still hold an access token, but every page checks the user
// with getUser(), which asks the auth server and fails once the session is
// gone, so they're signed out on their next request.
export async function signOutEverywhereAction(): Promise<ActionResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You need to sign in again." };

  const limit = await checkRateLimit(`sign-out-all:${user.id}`, RATE_SIGN_OUT_ALL);
  if (!limit.ok) return { ok: false, error: rateLimitMessage(limit) };

  const { error } = await supabase.auth.signOut({ scope: "global" });
  if (error) {
    await reportError(error, { context: { op: "sign-out-everywhere", userId: user.id } });
    return { ok: false, error: "Couldn't sign out your other devices. Please try again." };
  }

  redirect("/login?signedOut=everywhere");
}
