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
