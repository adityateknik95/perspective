"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { safeNextPath } from "@/lib/safe-redirect";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, type LoginInput } from "@/lib/validation/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import { GoogleButton } from "@/components/auth/google-button";
import { loginAction } from "./actions";
import { CodeSignIn } from "./code-sign-in";

interface LoginFormProps {
  next?: string;
  oauthError?: string;
  signedOutEverywhere?: boolean;
}

export function LoginForm({ next, oauthError, signedOutEverywhere }: LoginFormProps) {
  // Validated here too (not just in the action / callback) because this
  // value is forwarded into the Google OAuth redirect.
  const nextUrl = safeNextPath(next) ?? "/";
  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(
    oauthError ? "Sign-in failed. Try again." : null,
  );

  const [method, setMethod] = useState<"password" | "code">("password");

  const {
    register,
    handleSubmit,
    setError,
    getValues,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    mode: "onBlur",
  });

  async function onSubmit(values: LoginInput) {
    setFormError(null);
    startTransition(async () => {
      const formData = new FormData();
      formData.append("email", values.email);
      formData.append("password", values.password);
      formData.append("next", nextUrl);

      const result = await loginAction(formData);

      // A successful sign-in redirects on the server side, so we only reach
      // this branch on failure.
      if (result && !result.ok) {
        if (result.fieldErrors) {
          for (const [name, msg] of Object.entries(result.fieldErrors)) {
            setError(name as keyof LoginInput, { message: msg });
          }
        }
        setFormError(result.error);
      }
    });
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-display-md text-ink">
          Welcome back<span className="italic">.</span>
        </h1>
        {signedOutEverywhere && (
          <p role="status" className="mt-3 font-mono text-meta-sm uppercase text-ink-muted">
            You&apos;ve been signed out on all devices.
          </p>
        )}
      </div>

      <GoogleButton next={nextUrl}>Sign in with Google</GoogleButton>

      <div className="flex items-center gap-4">
        <hr className="flex-1 border-rule" />
        <span className="font-mono text-meta-sm uppercase text-ink-muted">
          or
        </span>
        <hr className="flex-1 border-rule" />
      </div>

      {method === "code" ? (
        <CodeSignIn
          next={nextUrl}
          initialEmail={getValues("email") ?? ""}
          onUsePassword={() => {
            setFormError(null);
            setMethod("password");
          }}
        />
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              invalid={!!errors.email}
              aria-describedby={errors.email ? "email-error" : undefined}
              {...register("email")}
            />
            <FieldError id="email-error" message={errors.email?.message} />
          </div>

          {/* DOM order is label → input → "Forgot?" → error, so Tab goes
              email → password → Forgot? (WCAG 2.4.3). The grid keeps
              "Forgot?" visually on the label row. */}
          <div className="grid grid-cols-[1fr_auto] items-baseline">
            <Label htmlFor="password" className="col-start-1 row-start-1">
              Password
            </Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              invalid={!!errors.password}
              aria-describedby={errors.password ? "password-error" : undefined}
              className="col-span-2 row-start-2"
              {...register("password")}
            />
            <Link
              href="/forgot-password"
              className="col-start-2 row-start-1 font-mono text-meta-sm uppercase text-wine underline-offset-4 hover:underline"
            >
              Forgot?
            </Link>
            <FieldError
              id="password-error"
              message={errors.password?.message}
              className="col-span-2 row-start-3"
            />
          </div>

          {formError && (
            <p
              role="alert"
              className="font-mono text-meta-sm uppercase text-danger"
            >
              {formError}
            </p>
          )}

          <Button
            type="submit"
            size="lg"
            disabled={isPending}
            className="w-full"
          >
            {isPending ? "Signing in…" : "Sign in"}
          </Button>

          <Button
            type="button"
            variant="link"
            onClick={() => {
              setFormError(null);
              setMethod("code");
            }}
          >
            Email me a sign-in code instead
          </Button>
        </form>
      )}

      <p className="font-mono text-meta-sm uppercase text-ink-muted">
        New here?{" "}
        <Link
          href="/signup"
          className="text-wine underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}
