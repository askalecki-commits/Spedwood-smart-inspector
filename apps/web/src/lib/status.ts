import type { Tone } from "@/components/ui";

export const walkTone: Record<string, Tone> = {
  planned: "warn", in_progress: "info", completed: "ok", incomplete: "nok", missed: "nok", cancelled: "idle",
};
export const resultTone: Record<string, Tone> = {
  ok: "ok", nok: "nok", na: "idle", needs_repair: "warn", critical: "nok", skipped: "idle",
};
export const issueTone: Record<string, Tone> = {
  open: "nok", in_progress: "warn", resolved: "info", verified: "ok", closed: "idle", rejected: "idle",
};
export const priorityTone: Record<string, Tone> = { low: "idle", medium: "info", high: "warn", critical: "nok" };
export const revisionTone: Record<string, Tone> = {
  draft: "idle", in_review: "warn", approved: "ok", rejected: "nok", superseded: "idle", archived: "idle",
};
