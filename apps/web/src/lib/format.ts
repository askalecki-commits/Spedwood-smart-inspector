import type { Lang } from "@/lib/i18n";

const locales: Record<Lang, string> = { pl: "pl-PL", en: "en-GB", uk: "uk-UA", de: "de-DE" };
export const TZ = "Europe/Warsaw";

export function fmtDateTime(v: string | null | undefined, lang: Lang = "pl") {
  if (!v) return "—";
  return new Intl.DateTimeFormat(locales[lang], { dateStyle: "short", timeStyle: "short", timeZone: TZ }).format(new Date(v));
}
export function fmtDate(v: string | null | undefined, lang: Lang = "pl") {
  if (!v) return "—";
  return new Intl.DateTimeFormat(locales[lang], { dateStyle: "medium", timeZone: TZ }).format(new Date(v));
}
export function fmtTime(v: string | null | undefined, lang: Lang = "pl") {
  if (!v) return "—";
  return new Intl.DateTimeFormat(locales[lang], { timeStyle: "short", timeZone: TZ }).format(new Date(v));
}
export function minutesAgo(v: string | null | undefined) {
  if (!v) return Infinity;
  return (Date.now() - new Date(v).getTime()) / 60000;
}

/** Current time for server-rendered comparisons (server components render once per request). */
export function nowMs() { return Date.now(); }
