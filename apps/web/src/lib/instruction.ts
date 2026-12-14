import { z } from "zod";

const media = z.object({ path: z.string().max(500), type: z.enum(["image", "video", "file"]).default("image"), caption: z.string().max(500).optional() });
const example = z.object({ text: z.string().max(2000).default(""), media: z.array(media).max(10).default([]) });

export const contentSchema = z.object({
  purpose: z.string().max(5000).default(""),
  ppe: z.array(z.string().max(200)).max(30).default([]),
  hazards: z.array(z.object({ text: z.string().max(1000), severity: z.enum(["low", "medium", "high"]).default("medium") })).max(50).default([]),
  warnings: z.array(z.string().max(1000)).max(30).default([]),
  steps: z.array(z.object({
    id: z.string().max(64),
    title: z.string().max(300).default(""),
    description: z.string().max(10000).default(""),
    warning: z.string().max(1000).optional().nullable(),
    media: z.array(media).max(20).default([]),
    good_example: example.optional().nullable(),
    bad_example: example.optional().nullable(),
  })).max(200).default([]),
  videos: z.array(z.object({ url: z.string().max(1000).optional(), path: z.string().max(500).optional(), caption: z.string().max(500).optional() })).max(20).default([]),
});
export type InstructionContent = z.infer<typeof contentSchema>;

/** All storage paths referenced by the content (to sign URLs and to validate tenant prefixes). */
export function contentPaths(c: InstructionContent): string[] {
  const out: string[] = [];
  c.steps.forEach((s) => {
    s.media.forEach((m) => out.push(m.path));
    s.good_example?.media.forEach((m) => out.push(m.path));
    s.bad_example?.media.forEach((m) => out.push(m.path));
  });
  c.videos.forEach((v) => v.path && out.push(v.path));
  return out;
}
