"use server";

import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import {
  loginCodeRequestSchema,
  loginCodeVerifySchema,
} from "@/lib/validation/auth";
import { safeNextPath } from "@/lib/safe-redirect";
import { checkRateLimit, rateLimitMessage } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request-ip";
import { reportError } from "@/lib/monitoring";
import {
  fieldErrorsFromZod,
  type ActionResult,
} from "@/lib/action-result";
import { redirectAfterSignIn } from "./redirect-after-sign-in";

// Password-free sign-in: we email a one-time code, the user types it back.
//
// Sending: each code is an email in someone's inbox, so it's limited like
// password reset — per address (nobody gets mail-bombed) and per IP (one
// client can't walk a list). The limits apply whether or not the account
// exists, so hitting one reveals nothing.
//
// Verifying: a 6-digit code has a million values. Five guesses per address
// per 15 minutes, on a code that expires and is replaced by every resend,
// leaves an attacker no realistic chance; the IP limit stops one client from
// spraying guesses across many accounts.
const RATE_SEND_EMAIL = { max: 5, windowMs: 60 * 60_000 };
const RATE_SEND_IP = { max: 10, windowMs: 60 * 60_000 };
const RATE_VERIFY_EMAIL = { max: 5, windowMs: 15 * 60_000 };
const RATE_VERIFY_IP = { max: 20, windowMs: 15 * 60_000 };

// Supabase's answer when shouldCreateUser is false and no account exists.
const UNKNOWN_ACCOUNT_CODE = "otp_disabled";

export async function sendLoginCodeAction(
  formData: FormData,
): Promise<ActionResult> {
  const parsed = loginCodeRequestSchema.safeParse({
    email: formData.get("email"),
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please enter a valid email.",
      fieldErrors: fieldErrorsFromZod(parsed.error),
    };
  }

  const email = parsed.data.email.toLowerCase();
  for (const [key, rate] of [
    [`login-code:send:ip:${clientIp(headers())}`, RATE_SEND_IP],
    [`login-code:send:email:${email}`, RATE_SEND_EMAIL],
  ] as const) {
    const limit = await checkRateLimit(key, rate);
    if (!limit.ok) return { ok: false, error: rateLimitMessage(limit) };
  }

  const origin =
    headers().get("origin") ?? process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const next = safeNextPath(formData.get("next")) ?? "/";

  const supabase = createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      // Sign-in only. Accounts are created through /signup, which collects a
      // username; a code request must never create one as a side effect.
      shouldCreateUser: false,
      // Used if the email template also carries a link instead of just the
      // code; the callback finishes sign-in the same way OAuth does.
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });

  // Report success either way, so this can't be used to check which emails
  // have accounts. Real failures (SMTP down, Supabase's own email limit)
  // still reach monitoring.
  if (error && error.code !== UNKNOWN_ACCOUNT_CODE) {
    await reportError(error, { context: { op: "login-code:send" } });
  }

  return { ok: true };
}

export async function verifyLoginCodeAction(
  formData: FormData,
): Promise<ActionResult> {
  const parsed = loginCodeVerifySchema.safeParse({
    email: formData.get("email"),
    code: formData.get("code"),
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please fix the errors below.",
      fieldErrors: fieldErrorsFromZod(parsed.error),
    };
  }

  const email = parsed.data.email.toLowerCase();
  for (const [key, rate] of [
    [`login-code:verify:ip:${clientIp(headers())}`, RATE_VERIFY_IP],
    [`login-code:verify:email:${email}`, RATE_VERIFY_EMAIL],
  ] as const) {
    const limit = await checkRateLimit(key, rate);
    if (!limit.ok) return { ok: false, error: rateLimitMessage(limit) };
  }

  const supabase = createClient();
  const { data, error } = await supabase.auth.verifyOtp({
    email,
    token: parsed.data.code,
    type: "email",
  });

  if (error) {
    return {
      ok: false,
      error: "That code is wrong or has expired.",
      fieldErrors: { code: "Check the code, or send a new one." },
    };
  }

  return redirectAfterSignIn(supabase, data.user?.id, formData.get("next"));
}
