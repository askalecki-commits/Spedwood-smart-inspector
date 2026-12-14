"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/** Subscribes to realtime changes (RLS-filtered) and refreshes server data, throttled to once per 3 s. */
export function LiveRefresh({ orgId, label }: { orgId: string; label: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<string>("…");
  const last = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const supabase = createClient();
    const refresh = () => {
      const now = Date.now();
      if (timer.current) return;
      const wait = Math.max(0, 3000 - (now - last.current));
      timer.current = setTimeout(() => { last.current = Date.now(); timer.current = null; router.refresh(); }, wait);
    };
    const ch = supabase.channel(`org-${orgId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "walks", filter: `org_id=eq.${orgId}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "walk_point_results", filter: `org_id=eq.${orgId}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "issues", filter: `org_id=eq.${orgId}` }, refresh)
      .subscribe((s) => setStatus(s));
    const poll = setInterval(refresh, 60000); // safety net if websocket is blocked by a proxy
    return () => { supabase.removeChannel(ch); clearInterval(poll); if (timer.current) clearTimeout(timer.current); };
  }, [orgId, router]);
  return (
    <span className="inline-flex items-center gap-2 text-sm">
      <span className={`h-2.5 w-2.5 rounded-full ${status === "SUBSCRIBED" ? "bg-ok" : "bg-idle"}`} aria-hidden />
      {label} {status === "SUBSCRIBED" ? "✓" : ""}
    </span>
  );
}
