"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { signOutEverywhereAction } from "./sign-out-everywhere-action";

// Its own section, like DeleteAccountSection: a separate submit that ends the
// current session too, so it asks once before acting.
export function SignOutEverywhereSection() {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function signOutEverywhere() {
    setError(null);
    startTransition(async () => {
      // On success the action redirects to /login, so we only see failures.
      const result = await signOutEverywhereAction();
      if (result && !result.ok) setError(result.error);
    });
  }

  return (
    <section
      aria-labelledby="sign-out-everywhere-heading"
      className="mt-16 border-t border-rule pt-10"
    >
      <h2
        id="sign-out-everywhere-heading"
        className="font-mono text-meta-sm uppercase text-ink-muted"
      >
        Sign out of all devices
      </h2>
      <p className="mt-3 font-body text-reading-sm text-ink-soft">
        Signs you out everywhere you&apos;re signed in to Perspective, including
        this browser. Use it if you signed in on a shared computer or think
        someone else has access to your account.
      </p>

      <div className="mt-6 flex flex-wrap gap-3">
        {!confirming ? (
          <Button variant="secondary" onClick={() => setConfirming(true)}>
            Sign out of all devices…
          </Button>
        ) : (
          <>
            <Button onClick={signOutEverywhere} disabled={isPending}>
              {isPending ? "Signing out…" : "Sign out everywhere"}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setConfirming(false);
                setError(null);
              }}
              disabled={isPending}
            >
              Cancel
            </Button>
          </>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-4 font-mono text-meta-sm uppercase text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
