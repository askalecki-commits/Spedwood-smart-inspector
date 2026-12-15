import { describe, expect, it } from "vitest";
import { MockLanguageModelV4 } from "ai/test";
import { draftChecklist, draftInstruction, translateInstruction } from "./ai-core";
import { contentSchema } from "./instruction";

function mock(payload: unknown, seen?: { prompt?: unknown }) {
  return new MockLanguageModelV4({
    doGenerate: async (opts) => {
      if (seen) seen.prompt = opts.prompt;
      return {
        content: [{ type: "text", text: JSON.stringify(payload) }],
        finishReason: { unified: "stop", raw: undefined },
        usage: { inputTokens: { total: 11, noCache: 11, cacheRead: undefined, cacheWrite: undefined }, outputTokens: { total: 22, text: 22, reasoning: undefined } },
        warnings: [],
      };
    },
  });
}

describe("AI assistant core", () => {
  it("turns a model draft into valid instruction content and sends photos", async () => {
    const seen: { prompt?: unknown } = {};
    const model = mock({
      purpose: "Bezpieczna wymiana piły.", ppe: ["Rękawice"], hazards: [{ text: "Skaleczenie", severity: "high" }], warnings: [],
      steps: [{ title: "Odłącz zasilanie", description: "Wyłącz i zablokuj wyłącznik.", warning: "LOTO", good_example: null, bad_example: "Praca pod napięciem" }],
    }, seen);
    const r = await draftInstruction(model, { title: "Wymiana piły", category: "BHP", language: "pl", notes: "wymiana brzeszczotu", images: [{ data: "AAAA", mediaType: "image/jpeg" }] });
    expect(() => contentSchema.parse(r.content)).not.toThrow();
    expect(r.content.steps[0]).toMatchObject({ title: "Odłącz zasilanie", media: [], good_example: null, bad_example: { text: "Praca pod napięciem", media: [] } });
    expect(r.content.steps[0].id).toMatch(/^ai/);
    expect(JSON.stringify(seen.prompt)).toContain("image/jpeg");
    expect(JSON.stringify(seen.prompt)).toContain("never claim compliance".replace("never", "Never"));
    expect(r.usage.inputTokens).toBe(11);
  });

  it("translates texts but keeps ids and media paths", async () => {
    const c = contentSchema.parse({ purpose: "Cel", ppe: ["Okulary"], steps: [{ id: "s1", title: "Krok", description: "Opis", media: [{ path: "org/a.jpg", caption: "Podpis" }] }] });
    // title, purpose, ppe, step(title, description, warning, good, bad), caption
    const model = mock({ items: ["Title", "Purpose", "Goggles", "Step", "Description", "", "", "", "Caption"] });
    const r = await translateInstruction(model, c, "en", "Tytuł");
    expect(r.title).toBe("Title");
    expect(r.content.steps[0]).toMatchObject({ id: "s1", title: "Step", description: "Description", media: [{ path: "org/a.jpg", caption: "Caption" }] });
    await expect(translateInstruction(mock({ items: ["only one"] }), c, "en", "Tytuł")).rejects.toThrow(/items/);
  });

  it("caps and cleans proposed checklist questions", async () => {
    const model = mock({ items: [
      { question: "Osłona piły zamknięta?", help_text: null, item_type: "ok_nok", options: ["x"], unit: null, min_value: null, max_value: null, photo_on_fail: true },
      { question: "Stan pasa", help_text: null, item_type: "single_choice", options: ["dobry"], unit: null, min_value: null, max_value: null, photo_on_fail: false },
      { question: "Temperatura łożyska", help_text: null, item_type: "temperature", options: [], unit: "°C", min_value: 90, max_value: 10, photo_on_fail: false },
      { question: "Czwarte", help_text: null, item_type: "text", options: [], unit: null, min_value: null, max_value: null, photo_on_fail: false },
    ] });
    const r = await draftChecklist(model, { name: "Piła", description: "kontrola piły", count: 3, language: "pl", existing: [] });
    expect(r.items.map((i) => i.question)).toEqual(["Osłona piły zamknięta?", "Temperatura łożyska"]); // invalid choice dropped, capped at 3 before filtering
    expect(r.items[0].options).toEqual([]);
    expect(r.items[1].min_value).toBeNull();
  });
});
