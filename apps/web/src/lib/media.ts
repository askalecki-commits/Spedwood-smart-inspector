import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Short-lived signed URLs for private media (photos never get public URLs). */
export async function signUrls(paths: (string | null | undefined)[], seconds = 3600): Promise<Record<string, string>> {
  const list = [...new Set(paths.filter((p): p is string => !!p && !/^https?:/.test(p)))];
  if (!list.length) return {};
  const supabase = await createClient();
  const { data } = await supabase.storage.from("media").createSignedUrls(list, seconds);
  const out: Record<string, string> = {};
  (data ?? []).forEach((d) => { if (d.signedUrl && d.path) out[d.path] = d.signedUrl; });
  return out;
}
