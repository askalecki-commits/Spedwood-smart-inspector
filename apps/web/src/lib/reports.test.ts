import { describe, expect, it } from "vitest";
import { pareto, parsePeriod, pct, toCsv, zonedMidnight } from "./reports";

describe("reports", () => {
  it("computes local midnight in Warsaw across DST", () => {
    expect(zonedMidnight("2026-01-15", "Europe/Warsaw").toISOString()).toBe("2026-01-14T23:00:00.000Z");
    expect(zonedMidnight("2026-07-15", "Europe/Warsaw").toISOString()).toBe("2026-07-14T22:00:00.000Z");
  });
  it("parses an inclusive period and defaults to the last 30 days", () => {
    const p = parsePeriod({ from: "2026-03-01", to: "2026-03-31" }, "Europe/Warsaw");
    expect(p.start.toISOString()).toBe("2026-02-28T23:00:00.000Z");
    expect(p.end.toISOString()).toBe("2026-03-31T22:00:00.000Z"); // DST starts 29 March
    const d = parsePeriod({}, "Europe/Warsaw", new Date("2026-12-15T12:00:00Z"));
    expect([d.from, d.to]).toEqual(["2026-11-16", "2026-12-15"]);
    expect(parsePeriod({ from: "2026-05-10", to: "2026-05-01" }, "UTC", new Date("2026-06-01T00:00:00Z")).from).toBe("2026-04-02");
    expect(parsePeriod({ from: "x'; drop", to: "nope" }, "UTC", new Date("2026-06-01T10:00:00Z")).to).toBe("2026-06-01");
  });
  it("builds a sorted Pareto with cumulative share", () => {
    expect(pareto([{ k: "a", nok: 1 }, { k: "b", nok: 3 }]).map((r) => [r.k, r.cum])).toEqual([["b", 75], ["a", 100]]);
    expect(pct(1, 3)).toBe(33.3);
    expect(pct(1, 0)).toBeNull();
  });
  it("writes CSV with BOM, quoting and formula neutralisation", () => {
    const csv = toCsv([["a;b", 'say "hi"', "=HYPERLINK(1)", null, 5]]);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain('"a;b";"say ""hi""";\'=HYPERLINK(1);;5');
  });
});
