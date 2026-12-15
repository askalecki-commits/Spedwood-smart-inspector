import { pl, type Dict } from "./pl";
import { en } from "./en";
import { uk } from "./uk";
import { de } from "./de";

export const LANGUAGES = ["pl", "en", "uk", "de"] as const;
export type Lang = (typeof LANGUAGES)[number];
export const LANGUAGE_NAMES: Record<Lang, string> = { pl: "Polski", en: "English", uk: "Українська", de: "Deutsch" };

const dicts: Record<Lang, Dict> = { pl, en, uk, de };

export function isLang(v: unknown): v is Lang {
  return typeof v === "string" && (LANGUAGES as readonly string[]).includes(v);
}

export function getDict(lang: string | null | undefined): Dict {
  return dicts[isLang(lang) ? lang : "pl"];
}

export type { Dict };
