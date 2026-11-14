import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { __resetRateLimits } from "@/lib/rate-limit";
import { sendLoginCodeAction, verifyLoginCodeAction } from "./code-actions";

let ip = "203.0.113.1";
const signInWithOtp = vi.fn();
const verifyOtp = vi.fn();
const reportError = vi.fn();
const redirect = vi.fn((url: string) => {
  // next/navigation's redirect throws to unwind; mirror that.
  throw new Error(`REDIRECT ${url}`);
});

vi.mock("next/headers", () => ({
  headers: () =>
    new Headers({ "x-forwarded-for": ip, origin: "https://perspective.test" }),
}));
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirect(url) }));
vi.mock("@/lib/monitoring", () => ({
  reportError: (...args: unknown[]) => reportError(...args),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: () => ({
    auth: { signInWithOtp, verifyOtp },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { username: "alice", display_name: "Alice", signature_lenses: ["grief"] },
          }),
        }),
      }),
    }),
  }),
}));

function sendForm(email: string, next?: string) {
  const f = new FormData();
  f.set("email", email);
  if (next) f.set("next", next);
  return f;
}

function verifyForm(email: string, code: string, next?: string) {
  const f = sendForm(email, next);
  f.set("code", code);
  return f;
}

beforeEach(() => {
  ip = "203.0.113.1";
  vi.clearAllMocks();
  signInWithOtp.mockResolvedValue({ data: {}, error: null });
  verifyOtp.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });
});
afterEach(() => __resetRateLimits());

describe("sendLoginCodeAction", () => {
  it("sends a code without ever creating an account", async () => {
    const res = await sendLoginCodeAction(sendForm("Alice@Example.com", "/write/new"));
    expect(res).toEqual({ ok: true });
    expect(signInWithOtp).toHaveBeenCalledWith({
      email: "alice@example.com",
      options: {
        shouldCreateUser: false,
        emailRedirectTo: "https://perspective.test/auth/callback?next=%2Fwrite%2Fnew",
      },
    });
  });

  it("reports success for an unknown email, so it can't reveal who has an account", async () => {
    signInWithOtp.mockResolvedValue({
      data: {},
      error: { code: "otp_disabled", message: "Signups not allowed for otp" },
    });
    expect(await sendLoginCodeAction(sendForm("nobody@example.com"))).toEqual({ ok: true });
    expect(reportError).not.toHaveBeenCalled();
  });

  it("still reports success on a real failure, but sends it to monitoring", async () => {
    signInWithOtp.mockResolvedValue({
      data: {},
      error: { code: "unexpected_failure", message: "Error sending magic link email" },
    });
    expect(await sendLoginCodeAction(sendForm("alice@example.com"))).toEqual({ ok: true });
    expect(reportError).toHaveBeenCalledOnce();
  });

  it("rejects an invalid email without calling Supabase", async () => {
    const res = await sendLoginCodeAction(sendForm("not-an-email"));
    expect(res).toMatchObject({ ok: false, fieldErrors: { email: expect.any(String) } });
    expect(signInWithOtp).not.toHaveBeenCalled();
  });

  it("stops one address after 5 codes an hour, even from rotating IPs", async () => {
    for (let i = 0; i < 5; i++) {
      ip = `198.51.100.${i}`;
      await sendLoginCodeAction(sendForm("Target@Example.com"));
    }
    ip = "198.51.100.99";
    const res = await sendLoginCodeAction(sendForm("target@example.com"));
    expect(res).toMatchObject({ ok: false, error: expect.stringMatching(/^Slow down/) });
    expect(signInWithOtp).toHaveBeenCalledTimes(5);
  });

  it("stops one IP after 10 codes an hour across different addresses", async () => {
    for (let i = 0; i < 10; i++) await sendLoginCodeAction(sendForm(`user${i}@example.com`));
    const res = await sendLoginCodeAction(sendForm("another@example.com"));
    expect(res).toMatchObject({ ok: false, error: expect.stringMatching(/^Slow down/) });
    expect(signInWithOtp).toHaveBeenCalledTimes(10);
  });
});

describe("verifyLoginCodeAction", () => {
  it("signs in with a correct code and goes to the profile", async () => {
    await expect(verifyLoginCodeAction(verifyForm("Alice@Example.com", "123 456"))).rejects.toThrow(
      "REDIRECT /alice",
    );
    expect(verifyOtp).toHaveBeenCalledWith({
      email: "alice@example.com",
      token: "123456",
      type: "email",
    });
  });

  it("honours a safe next path", async () => {
    await expect(
      verifyLoginCodeAction(verifyForm("alice@example.com", "123456", "/settings")),
    ).rejects.toThrow("REDIRECT /settings");
  });

  it("ignores an off-site next path", async () => {
    await expect(
      verifyLoginCodeAction(verifyForm("alice@example.com", "123456", "//evil.example")),
    ).rejects.toThrow("REDIRECT /alice");
  });

  it("says the code is wrong without redirecting", async () => {
    verifyOtp.mockResolvedValue({ data: { user: null }, error: { message: "Token has expired or is invalid" } });
    const res = await verifyLoginCodeAction(verifyForm("alice@example.com", "000000"));
    expect(res).toMatchObject({ ok: false, error: "That code is wrong or has expired." });
    expect(redirect).not.toHaveBeenCalled();
  });

  it("rejects something that isn't a code without calling Supabase", async () => {
    const res = await verifyLoginCodeAction(verifyForm("alice@example.com", "12ab"));
    expect(res).toMatchObject({ ok: false, fieldErrors: { code: expect.any(String) } });
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it("allows 5 guesses per address per 15 minutes, even from rotating IPs", async () => {
    verifyOtp.mockResolvedValue({ data: { user: null }, error: { message: "invalid" } });
    for (let i = 0; i < 5; i++) {
      ip = `198.51.100.${i}`;
      await verifyLoginCodeAction(verifyForm("target@example.com", "000000"));
    }
    ip = "198.51.100.99";
    const res = await verifyLoginCodeAction(verifyForm("TARGET@example.com", "111111"));
    expect(res).toMatchObject({ ok: false, error: expect.stringMatching(/^Slow down/) });
    expect(verifyOtp).toHaveBeenCalledTimes(5);
  });
});
