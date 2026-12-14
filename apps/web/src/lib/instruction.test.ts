import { describe, expect, it } from "vitest";
import { contentPaths, contentSchema } from "./instruction";

describe("instruction content", () => {
  it("fills defaults for an empty draft", () => {
    const c = contentSchema.parse({});
    expect(c.steps).toEqual([]);
    expect(c.ppe).toEqual([]);
  });
  it("collects every referenced media path (for tenant-prefix validation)", () => {
    const c = contentSchema.parse({
      steps: [{ id: "1", media: [{ path: "org/a.jpg" }], good_example: { media: [{ path: "org/g.jpg" }] }, bad_example: { media: [{ path: "org/b.jpg" }] } }],
      videos: [{ path: "org/v.mp4" }],
    });
    expect(contentPaths(c)).toEqual(expect.arrayContaining(["org/a.jpg", "org/g.jpg", "org/b.jpg"]));
  });
  it("rejects oversized input", () => {
    expect(() => contentSchema.parse({ steps: Array.from({ length: 201 }, (_, i) => ({ id: String(i) })) })).toThrow();
    expect(() => contentSchema.parse({ hazards: [{ text: "x", severity: "extreme" }] })).toThrow();
  });
});
