import { generateText, Output, type LanguageModel } from "ai";
import { z } from "zod";
import type { InstructionContent } from "@/lib/instruction";

/** Pure AI functions (no I/O besides the model call) so they can be unit-tested with a mock model. */

const LANG_NAMES = { pl: "Polish", en: "English", uk: "Ukrainian", de: "German" } as const;
export type AiLang = keyof typeof LANG_NAMES;

const SAFETY = [
  "You help a wood-processing plant (sawmill, planing, drying, panels) write work instructions and inspection checklists.",
  "Everything you produce is a DRAFT that qualified people will review and approve; never state that it is approved, complete or compliant.",
  "Never claim compliance or certification with ISO or any law or standard. Do not invent legal references, numbers of regulations, or machine data you were not given.",
  "Prefer concrete, short, imperative sentences a production worker understands. Include lockout/tagout, guards and PPE where the task involves machines.",
  "If information is missing, write a step that tells the reviewer what to verify (e.g. 'Sprawdź: ...') instead of guessing.",
].join("\n");

const draftSchema = z.object({
  purpose: z.string().describe("1-3 sentences: purpose and scope of the instruction"),
  ppe: z.array(z.string()).max(12).describe("required personal protective equipment"),
  hazards: z.array(z.object({ text: z.string(), severity: z.enum(["low", "medium", "high"]) })).max(15),
  warnings: z.array(z.string()).max(10).describe("general warnings shown at the top"),
  steps: z.array(z.object({
    title: z.string().describe("short imperative step title"),
    description: z.string().describe("how to do it, 1-4 sentences"),
    warning: z.string().nullable().describe("step-specific warning or null"),
    good_example: z.string().nullable().describe("what correct looks like, or null"),
    bad_example: z.string().nullable().describe("typical mistake, or null"),
  })).min(1).max(40),
});

export type DraftInput = { title: string; category: string; workstation?: string | null; asset?: string | null; language: AiLang; notes: string; images: { data: string; mediaType: string }[] };

let seq = 0;
const stepId = () => `ai${Date.now().toString(36)}${(seq++).toString(36)}`;

export async function draftInstruction(model: LanguageModel, input: DraftInput) {
  const res = await generateText({
    model,
    system: SAFETY,
    output: Output.object({ schema: draftSchema }),
    messages: [{
      role: "user",
      content: [
        { type: "text", text: [
          `Write a work instruction in ${LANG_NAMES[input.language]}.`,
          `Title: ${input.title}`, `Category: ${input.category}`,
          input.workstation ? `Workstation: ${input.workstation}` : "", input.asset ? `Machine: ${input.asset}` : "",
          "Description from the plant (may be informal):", input.notes || "(none – use the title and photos)",
          input.images.length ? "Photos of the workstation are attached; use only what is visible, do not guess hidden details." : "",
        ].filter(Boolean).join("\n") },
        ...input.images.map((img) => ({ type: "file" as const, mediaType: img.mediaType, data: img.data })),
      ],
    }],
  });
  const o = res.output;
  const content: InstructionContent = {
    purpose: o.purpose, ppe: o.ppe, hazards: o.hazards, warnings: o.warnings, videos: [],
    steps: o.steps.map((s) => ({
      id: stepId(), title: s.title, description: s.description, warning: s.warning, media: [],
      good_example: s.good_example ? { text: s.good_example, media: [] } : null,
      bad_example: s.bad_example ? { text: s.bad_example, media: [] } : null,
    })),
  };
  return { content, usage: res.usage };
}

/** Translates only the texts of an instruction; ids, media paths and structure are kept unchanged. */
export async function translateInstruction(model: LanguageModel, c: InstructionContent, target: AiLang, title: string) {
  const texts: string[] = [title, c.purpose, ...c.ppe, ...c.hazards.map((h) => h.text), ...c.warnings];
  c.steps.forEach((s) => { texts.push(s.title, s.description, s.warning ?? "", s.good_example?.text ?? "", s.bad_example?.text ?? "");
    s.media.forEach((m) => texts.push(m.caption ?? "")); });
  const res = await generateText({
    model,
    system: `${SAFETY}\nTranslate technical shop-floor texts precisely. Keep numbers, units, codes and empty strings unchanged. Return exactly as many items as given, in the same order.`,
    output: Output.object({ schema: z.object({ items: z.array(z.string()) }) }),
    prompt: `Translate each item into ${LANG_NAMES[target]}:\n${JSON.stringify(texts)}`,
  });
  const out = res.output.items;
  if (out.length !== texts.length) throw new Error(`translation returned ${out.length} of ${texts.length} items`);
  let i = 0;
  const next = () => out[i++] ?? "";
  const tTitle = next();
  const translated: InstructionContent = {
    ...c,
    purpose: next(),
    ppe: c.ppe.map(() => next()),
    hazards: c.hazards.map((h) => ({ ...h, text: next() })),
    warnings: c.warnings.map(() => next()),
    steps: c.steps.map((s) => {
      const title = next(), description = next(), warning = next(), good = next(), bad = next();
      return { ...s, title, description, warning: s.warning ? warning : s.warning,
        good_example: s.good_example ? { ...s.good_example, text: good } : s.good_example,
        bad_example: s.bad_example ? { ...s.bad_example, text: bad } : s.bad_example,
        media: s.media.map((m) => { const cap = next(); return m.caption ? { ...m, caption: cap } : m; }) };
    }),
  };
  return { title: tTitle, content: translated, usage: res.usage };
}

export const AI_ITEM_TYPES = ["ok_nok", "yes_no", "number", "temperature", "pressure", "dimension", "text", "photo", "single_choice"] as const;

const checklistSchema = z.object({
  items: z.array(z.object({
    question: z.string(),
    help_text: z.string().nullable().describe("what exactly to look at, or null"),
    item_type: z.enum(AI_ITEM_TYPES),
    options: z.array(z.string()).describe("answer options, only for single_choice (2-6), otherwise empty"),
    unit: z.string().nullable().describe("unit for number/temperature/pressure/dimension, else null"),
    min_value: z.number().nullable(), max_value: z.number().nullable(),
    photo_on_fail: z.boolean().describe("require a photo when the answer fails"),
  })).min(1).max(30),
});
export type AiChecklistItem = z.infer<typeof checklistSchema>["items"][number];

export async function draftChecklist(model: LanguageModel, input: { name: string; description: string; count: number; language: AiLang; existing: string[] }) {
  const res = await generateText({
    model,
    system: `${SAFETY}\nFor numeric checks only give min/max limits when the user stated them; otherwise leave them null and say in help_text what the limit should be checked against.`,
    output: Output.object({ schema: checklistSchema }),
    prompt: [
      `Propose ${input.count} inspection questions in ${LANG_NAMES[input.language]} for the checklist "${input.name}".`,
      `What is checked: ${input.description}`,
      input.existing.length ? `Do not repeat these existing questions: ${JSON.stringify(input.existing.slice(0, 60))}` : "",
      "Questions must be checkable on site within a minute each. Use ok_nok for visual checks.",
    ].filter(Boolean).join("\n"),
  });
  const items = res.output.items.slice(0, input.count).map((it) => ({
    ...it,
    options: it.item_type === "single_choice" ? it.options.slice(0, 6) : [],
    min_value: it.min_value !== null && it.max_value !== null && it.min_value > it.max_value ? null : it.min_value,
  })).filter((it) => it.item_type !== "single_choice" || it.options.length >= 2);
  return { items, usage: res.usage };
}
