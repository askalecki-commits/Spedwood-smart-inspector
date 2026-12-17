import { z } from "zod";

const schema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  NEXT_PUBLIC_APP_URL: z.string().url(),
});

// Validated lazily so `next build` works without a live backend; the first request fails loudly if misconfigured.
export function publicEnv() {
  const parsed = schema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: publicKey(),
    NEXT_PUBLIC_APP_URL: appUrl(),
  });
  if (!parsed.success) {
    throw new Error(
      "Missing or invalid environment: " + parsed.error.issues.map((i) => i.path.join(".")).join(", ") +
        ". Copy apps/web/.env.example to .env.local.",
    );
  }
  return parsed.data;
}

/** Public (anon / publishable) key. The Vercel ↔ Supabase integration names it NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. */
export function publicKey() {
  return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
}

/**
 * Supabase URL used by server code (server components, route handlers, proxy). On a self-hosted install the browser
 * talks to the public HTTPS address, while the server reaches Supabase over the internal Docker network
 * (SUPABASE_INTERNAL_URL, e.g. http://gateway:8000): no hairpin through the company DNS and no need for the
 * Node runtime to trust the company/internal certificate authority.
 */
export function serverSupabaseUrl() {
  return process.env.SUPABASE_INTERNAL_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
}

/**
 * Cookie options for server clients. supabase-js derives the auth cookie name from the Supabase URL host; when the
 * server uses an internal URL it must still read/write the cookie the browser client (public URL) uses.
 */
export function serverCookieOptions(): { name: string } | undefined {
  if (!process.env.SUPABASE_INTERNAL_URL || !process.env.NEXT_PUBLIC_SUPABASE_URL) return undefined;
  return { name: authCookieName(process.env.NEXT_PUBLIC_SUPABASE_URL) };
}

/** Same rule as supabase-js' default storage key: `sb-<first label of the host>-auth-token`. */
export function authCookieName(supabaseUrl: string) {
  return `sb-${new URL(supabaseUrl).hostname.split(".")[0]}-auth-token`;
}

/** Server-only admin key (optional). The integration names it SUPABASE_SECRET_KEY. */
export function adminKey() {
  return process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
}

/**
 * Public base URL used in QR codes. On Vercel without NEXT_PUBLIC_APP_URL it falls back to the
 * production domain, so printed QR codes always point at production (never at a preview URL).
 */
export function appUrl() {
  const v = process.env.NEXT_PUBLIC_APP_URL
    || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
  return v.replace(/\/$/, "");
}
