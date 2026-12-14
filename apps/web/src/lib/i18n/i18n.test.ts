import { describe, expect, it } from "vitest";
import { pl } from "./pl";
import { en } from "./en";
import { uk } from "./uk";
import { de } from "./de";

function leaves(o: unknown, prefix = ""): Record<string, unknown> {
  if (typeof o !== "object" || o === null) return { [prefix]: o };
  return Object.entries(o).reduce((acc, [k, v]) => ({ ...acc, ...leaves(v, prefix ? `${prefix}.${k}` : k) }), {} as Record<string, unknown>);
}

describe("translations", () => {
  const base = leaves(pl);
  for (const [name, dict] of Object.entries({ en, uk, de })) {
    it(`${name} has every key with a non-empty text`, () => {
      const d = leaves(dict);
      for (const k of Object.keys(base)) {
        expect(d[k], k).toBeTypeOf("string");
        expect(String(d[k]).trim().length, k).toBeGreaterThan(0);
      }
    });
  }
});
