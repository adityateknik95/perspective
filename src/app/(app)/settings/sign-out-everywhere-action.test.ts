import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { __resetRateLimits } from "@/lib/rate-limit";
import { signOutEverywhereAction } from "./sign-out-everywhere-action";

const USER = "0b3f2a8e-5a1c-4c9e-9f0a-1d2e3f4a5b6c";

let user: { id: string } | null = { id: USER };
const signOut = vi.fn();
const reportError = vi.fn();
const redirect = vi.fn((url: string) => {
  // next/navigation's redirect throws to unwind; mirror that.
  throw new Error(`REDIRECT ${url}`);
});

vi.mock("next/navigation", () => ({ redirect: (url: string) => redirect(url) }));
vi.mock("@/lib/monitoring", () => ({
  reportError: (...args: unknown[]) => reportError(...args),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: () => ({
    auth: {
      getUser: async () => ({ data: { user } }),
      signOut,
    },
  }),
}));

beforeEach(() => {
  user = { id: USER };
  vi.clearAllMocks();
  signOut.mockResolvedValue({ error: null });
});
afterEach(() => __resetRateLimits());

describe("signOutEverywhereAction", () => {
  it("revokes every session, then sends the user to sign in", async () => {
    await expect(signOutEverywhereAction()).rejects.toThrow(
      "REDIRECT /login?signedOut=everywhere",
    );
    expect(signOut).toHaveBeenCalledWith({ scope: "global" });
  });

  it("does nothing without a signed-in user", async () => {
    user = null;
    expect(await signOutEverywhereAction()).toMatchObject({ ok: false });
    expect(signOut).not.toHaveBeenCalled();
  });

  it("reports a failure instead of claiming success", async () => {
    signOut.mockResolvedValue({ error: { message: "boom" } });
    const res = await signOutEverywhereAction();
    expect(res).toMatchObject({ ok: false, error: expect.stringMatching(/Couldn't sign out/) });
    expect(reportError).toHaveBeenCalledOnce();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("is limited to 5 times an hour", async () => {
    for (let i = 0; i < 5; i++) await signOutEverywhereAction().catch(() => {});
    const res = await signOutEverywhereAction();
    expect(res).toMatchObject({ ok: false, error: expect.stringMatching(/^Slow down/) });
    expect(signOut).toHaveBeenCalledTimes(5);
  });
});
