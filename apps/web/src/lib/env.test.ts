import { afterEach, describe, expect, it, vi } from "vitest";
import { authCookieName, serverCookieOptions, serverSupabaseUrl } from "./env";

afterEach(() => vi.unstubAllEnvs());

describe("self-hosted Supabase URLs", () => {
  it("derives the cookie name like supabase-js", () => {
    expect(authCookieName("https://inspektor.spedwood.pl")).toBe("sb-inspektor-auth-token");
    expect(authCookieName("https://abcd.supabase.co")).toBe("sb-abcd-auth-token");
    expect(authCookieName("http://127.0.0.1:54321")).toBe("sb-127-auth-token");
  });
  it("uses the public URL when no internal URL is set (Vercel/cloud)", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abcd.supabase.co");
    vi.stubEnv("SUPABASE_INTERNAL_URL", "");
    expect(serverSupabaseUrl()).toBe("https://abcd.supabase.co");
    expect(serverCookieOptions()).toBeUndefined();
  });
  it("uses the internal URL on the server but keeps the browser's cookie name", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://inspektor.spedwood.pl");
    vi.stubEnv("SUPABASE_INTERNAL_URL", "http://gateway:8000");
    expect(serverSupabaseUrl()).toBe("http://gateway:8000");
    expect(serverCookieOptions()).toEqual({ name: "sb-inspektor-auth-token" });
  });
});
