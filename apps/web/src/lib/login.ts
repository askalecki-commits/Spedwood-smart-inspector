/**
 * Logins without an e-mail address. Workers often have no company e-mail, so an administrator can give them a short
 * login (e.g. "jan.kowalski"). Supabase Auth needs an e-mail, so the login is stored as <login>@LOGIN_DOMAIN – an
 * address that never receives mail (accounts are created already confirmed; nothing is ever sent there).
 */
export const LOGIN_DOMAIN = "login.spedwood.local";

const MAP: Record<string, string> = { ą: "a", ć: "c", ę: "e", ł: "l", ń: "n", ó: "o", ś: "s", ź: "z", ż: "z", ä: "a", ö: "o", ü: "u", ß: "ss" };

/** Normalizes a short login: lower case, Polish letters → ASCII, spaces → dots, only [a-z0-9._-]. */
export function normalizeLogin(v: string): string {
  return v.trim().toLowerCase().replace(/[ąćęłńóśźżäöüß]/g, (c) => MAP[c] ?? c)
    .replace(/\s+/g, ".").replace(/[^a-z0-9._-]/g, "").replace(/\.{2,}/g, ".").replace(/^[._-]+|[._-]+$/g, "");
}

/** What the user typed in the login field → the e-mail used by Supabase Auth. */
export function toAuthEmail(v: string): string {
  const s = v.trim();
  return s.includes("@") ? s.toLowerCase() : `${normalizeLogin(s)}@${LOGIN_DOMAIN}`;
}

/** For display: the short login for generated addresses, the e-mail otherwise. */
export function displayLogin(email: string | null | undefined): string {
  if (!email) return "";
  return email.endsWith(`@${LOGIN_DOMAIN}`) ? email.slice(0, -LOGIN_DOMAIN.length - 1) : email;
}

/** Valid login or e-mail for a new account. */
export function isValidLogin(v: string): boolean {
  const s = v.trim();
  if (s.includes("@")) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && !s.toLowerCase().endsWith(`@${LOGIN_DOMAIN}`);
  const n = normalizeLogin(s);
  return n.length >= 3 && n.length <= 60;
}
