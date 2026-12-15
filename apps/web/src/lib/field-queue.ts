"use client";
/**
 * Offline queue for the phone-browser inspection. Results (with photo blobs) are stored in IndexedDB
 * first and sent with public.sync_walk when the connection allows. Each result has a client UUID,
 * so resending after a lost response never creates duplicates.
 */
import { createStore, del, entries, get, set } from "idb-keyval";
import { createClient } from "@/lib/supabase/client";
import type { Result } from "@/lib/field-rules";
import type { Json } from "@/lib/database.types";

type Entry = { result: Result; photos: Blob[]; state: "pending" | "accepted" | "rejected"; reason?: string; created: number };
type Finish = { walk_id: string; completed_at: string; status?: string };

const store = typeof indexedDB !== "undefined" ? createStore("ssi-field", "queue") : undefined;
const fkey = (walk: string) => `finish:${walk}`;

export function deviceId() {
  let id = localStorage.getItem("ssi_device_id");
  if (!id) { id = crypto.randomUUID(); localStorage.setItem("ssi_device_id", id); }
  return id;
}

export async function enqueue(result: Result, photos: Blob[]) {
  // one result per (walk, point): replace a pending/rejected one, never an accepted one
  for (const [k, v] of await entries<string, Entry>(store)) {
    if (k.startsWith("finish:")) continue;
    if (v.result.walk_id === result.walk_id && v.result.control_point_id === result.control_point_id) {
      if (v.state === "accepted") return false;
      await del(k, store);
    }
  }
  await set(result.client_uuid, { result, photos, state: "pending", created: Date.now() } satisfies Entry, store);
  return true;
}

export async function requestFinish(walkId: string) {
  await set(fkey(walkId), { walk_id: walkId, completed_at: new Date().toISOString() } satisfies Finish, store);
}

export async function listEntries() {
  return (await entries<string, Entry | Finish>(store)).filter(([k]) => !k.startsWith("finish:")).map(([, v]) => v as Entry);
}
export async function finishState(walkId: string) {
  return get<Finish>(fkey(walkId), store);
}
export async function pendingCount() {
  const all = await entries<string, Entry | Finish>(store);
  return all.filter(([k, v]) => (k.startsWith("finish:") ? !(v as Finish).status : (v as Entry).state === "pending")).length;
}

let running: Promise<{ ok: boolean; rejected: Record<string, string> }> | null = null;

/** Uploads photos and sends pending results per walk. Safe to call any time. */
export function flush(orgId: string) {
  running ??= doFlush(orgId).finally(() => { running = null; });
  return running;
}

async function doFlush(orgId: string) {
  const sb = createClient();
  const rejected: Record<string, string> = {};
  try {
    const all = await entries<string, Entry | Finish>(store);
    const byWalk = new Map<string, Entry[]>();
    const finishes = new Map<string, Finish>();
    for (const [k, v] of all) {
      if (k.startsWith("finish:")) { if (!(v as Finish).status) finishes.set((v as Finish).walk_id, v as Finish); continue; }
      const e = v as Entry;
      if (e.state !== "pending") continue;
      byWalk.set(e.result.walk_id, [...(byWalk.get(e.result.walk_id) ?? []), e]);
    }
    for (const w of finishes.keys()) if (!byWalk.has(w)) byWalk.set(w, []);

    for (const [walkId, list] of byWalk) {
      const results = [];
      for (const e of list) {
        const paths: string[] = [];
        for (const [i, blob] of e.photos.entries()) {
          const p = `${orgId}/walks/${walkId}/${e.result.client_uuid}-${i}.jpg`;
          const { error } = await sb.storage.from("media").upload(p, blob, { contentType: blob.type || "image/jpeg", upsert: false });
          if (error && !/exists|duplicate/i.test(error.message)) throw error;
          paths.push(p);
        }
        const r = e.result;
        results.push({
          client_uuid: r.client_uuid, control_point_id: r.control_point_id, status: r.status, qr_token: r.qr_token, scan_method: r.scan_method,
          scanned_at: r.scanned_at, started_at: r.started_at, finished_at: r.finished_at, comment: r.comment, na_reason: r.na_reason,
          skip_reason: r.skip_reason, photo_paths: paths,
          answers: Object.entries(r.answers).filter(([, v]) => v != null).map(([item_id, value]) => ({ item_id, value })),
        });
      }
      const fin = finishes.get(walkId);
      const { data, error } = await sb.rpc("sync_walk", { p: {
        walk_id: walkId, device_id: deviceId(), platform: "web", app_version: "web", pending_items: await pendingCount(),
        results, finish: !!fin, ...(fin ? { completed_at: fin.completed_at } : {}),
      } as unknown as Json });
      if (error) throw error;
      const res = data as { accepted: string[]; rejected: { client_uuid: string; reason: string }[]; walk_status: string };
      for (const e of list) {
        const rej = res.rejected.find((x) => x.client_uuid === e.result.client_uuid);
        if (rej) rejected[e.result.client_uuid] = rej.reason;
        await set(e.result.client_uuid, { ...e, photos: rej ? e.photos : [], state: rej ? "rejected" : "accepted", reason: rej?.reason }, store);
      }
      if (fin && (res.walk_status === "completed" || res.walk_status === "incomplete")) await set(fkey(walkId), { ...fin, status: res.walk_status }, store);
    }
    return { ok: true, rejected };
  } catch {
    return { ok: false, rejected };
  }
}
