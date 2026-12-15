"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui";

export function GenerateButton({ orgId, label, doneLabel }: { orgId: string; label: string; doneLabel: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <span className="inline-flex items-center gap-2">
      <Button variant="secondary" disabled={pending} onClick={() => start(async () => {
        const { data, error } = await createClient().rpc("generate_walks_now", { p_org: orgId, p_hours: 48 });
        setMsg(error ? error.message : `${doneLabel} ${data}`);
        router.refresh();
      })}>{label}</Button>
      {msg && <span className="text-sm text-muted">{msg}</span>}
    </span>
  );
}
