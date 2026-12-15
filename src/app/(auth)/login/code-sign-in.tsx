"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import {
  loginCodeRequestSchema,
  loginCodeVerifySchema,
} from "@/lib/validation/auth";
import { sendLoginCodeAction, verifyLoginCodeAction } from "./code-actions";

interface CodeSignInProps {
  next: string;
  initialEmail?: string;
  onUsePassword: () => void;
}

type Step = "email" | "code";

// Two steps on one screen: ask for the email, then for the code we sent to
// it. The server never says whether the address has an account, so the
// second step reads "if there's an account" rather than promising a mail.
export function CodeSignIn({ next, initialEmail = "", onUsePassword }: CodeSignInProps) {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function sendCode(event?: React.FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setFormError(null);
    setFieldErrors({});
    setNotice(null);

    const parsed = loginCodeRequestSchema.safeParse({ email });
    if (!parsed.success) {
      setFieldErrors({ email: parsed.error.issues[0]?.message ?? "Enter a valid email." });
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.append("email", parsed.data.email);
      formData.append("next", next);
      const result = await sendLoginCodeAction(formData);
      if (!result.ok) {
        setFieldErrors(result.fieldErrors ?? {});
        setFormError(result.error);
        return;
      }
      setCode("");
      setStep("code");
      setNotice(step === "code" ? "We sent a new code." : null);
    });
  }

  function verifyCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});
    setNotice(null);

    const parsed = loginCodeVerifySchema.safeParse({ email, code });
    if (!parsed.success) {
      setFieldErrors({ code: parsed.error.issues[0]?.message ?? "Enter the code from your email." });
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.append("email", parsed.data.email);
      formData.append("code", parsed.data.code);
      formData.append("next", next);
      // A correct code redirects on the server, so we only get here on failure.
      const result = await verifyLoginCodeAction(formData);
      if (result && !result.ok) {
        setFieldErrors(result.fieldErrors ?? {});
        setFormError(result.error);
      }
    });
  }

  const error = formError && (
    <p role="alert" className="font-mono text-meta-sm uppercase text-danger">
      {formError}
    </p>
  );

  if (step === "email") {
    return (
      <form onSubmit={sendCode} className="space-y-5" noValidate>
        <div>
          <Label htmlFor="code-email">Email</Label>
          <Input
            id="code-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            invalid={!!fieldErrors.email}
            aria-describedby={fieldErrors.email ? "code-email-error" : undefined}
          />
          <FieldError id="code-email-error" message={fieldErrors.email} />
        </div>

        {error}

        <Button type="submit" size="lg" disabled={isPending} className="w-full">
          {isPending ? "Sending…" : "Email me a sign-in code"}
        </Button>

        <Button type="button" variant="link" onClick={onUsePassword}>
          Use your password instead
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={verifyCode} className="space-y-5" noValidate>
      <p className="font-body text-reading-sm text-ink-soft">
        If there&apos;s an account for <span className="text-ink">{email.trim()}</span>,
        we&apos;ve emailed it a sign-in code. It can take a minute to arrive.
      </p>

      <div>
        <Label htmlFor="login-code">Sign-in code</Label>
        <Input
          id="login-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          maxLength={14}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          invalid={!!fieldErrors.code}
          aria-describedby={fieldErrors.code ? "login-code-error" : undefined}
          className="font-mono tracking-[0.3em]"
        />
        <FieldError id="login-code-error" message={fieldErrors.code} />
      </div>

      {notice && (
        <p role="status" className="font-mono text-meta-sm uppercase text-ink-muted">
          {notice}
        </p>
      )}
      {error}

      <Button type="submit" size="lg" disabled={isPending} className="w-full">
        {isPending ? "Signing in…" : "Sign in"}
      </Button>

      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <Button type="button" variant="link" disabled={isPending} onClick={() => sendCode()}>
          Send a new code
        </Button>
        <Button
          type="button"
          variant="link"
          disabled={isPending}
          onClick={() => {
            setStep("email");
            setCode("");
            setFormError(null);
            setFieldErrors({});
            setNotice(null);
          }}
        >
          Use a different email
        </Button>
      </div>
    </form>
  );
}
