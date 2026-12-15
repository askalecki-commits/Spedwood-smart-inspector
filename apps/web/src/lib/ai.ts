import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

/**
 * AI assistant configuration. Requests go through Vercel AI Gateway (plain "provider/model" id).
 * Auth: on Vercel the deployment's OIDC token is used automatically; elsewhere set AI_GATEWAY_API_KEY.
 * No key is stored in the code. Without AI_GATEWAY_MODEL the assistant is hidden.
 */
export function aiModel(): string | null {
  const m = process.env.AI_GATEWAY_MODEL?.trim();
  return m && /^[a-z0-9-]+\/[\w.:-]+$/i.test(m) ? m : null;
}

export function aiAvailable(): boolean {
  return !!aiModel() && !!(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN || process.env.VERCEL);
}

export function aiDailyLimit(): number {
  const n = Number(process.env.AI_DAILY_LIMIT);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 100;
}

type Db = SupabaseClient<Database>;

export async function aiUsageToday(supabase: Db, orgId: string): Promise<number> {
  const since = new Date(Date.now() - 86400000).toISOString();
  const { count } = await supabase.from("ai_requests").select("id", { count: "exact", head: true }).eq("org_id", orgId).gte("created_at", since);
  return count ?? 0;
}

export async function logAi(supabase: Db, row: { org_id: string; user_id: string; kind: "instruction_draft" | "instruction_translate" | "checklist_draft"; entity_id?: string | null; ok: boolean;
  usage?: { inputTokens?: number | { total?: number }; outputTokens?: number | { total?: number } } }) {
  const n = (v: number | { total?: number } | undefined) => (typeof v === "number" ? v : v?.total) ?? null;
  await supabase.from("ai_requests").insert({ org_id: row.org_id, user_id: row.user_id, kind: row.kind, model: aiModel() ?? "unknown",
    entity_id: row.entity_id ?? null, ok: row.ok, input_tokens: n(row.usage?.inputTokens), output_tokens: n(row.usage?.outputTokens) });
}

/** Short, user-safe error text (no stack traces, no request ids). */
export function aiErrorText(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/credit|insufficient|payment|402/i.test(msg)) return "AI Gateway: brak środków / no credits";
  if (/401|403|unauthori|forbidden|oidc|api key/i.test(msg)) return "AI Gateway: brak autoryzacji / not authorized";
  if (/429|rate/i.test(msg)) return "AI Gateway: limit / rate limited";
  return msg.slice(0, 160);
}
