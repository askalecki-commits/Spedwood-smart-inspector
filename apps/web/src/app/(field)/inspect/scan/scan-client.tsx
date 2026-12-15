"use client";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { QrScanner } from "@/components/field/qr-scanner";
import { tokenFromPayload } from "@/lib/field-rules";

/** Scans any company QR code and opens it through /q/<token> (which picks the phone view for workers). */
export function ScanClient({ hint, errorText, closeText, unknown }: { hint: string; errorText: string; closeText: string; unknown: string }) {
  const router = useRouter();
  const [bad, setBad] = useState(false);
  const sent = useRef(false);
  const onResult = useCallback((raw: string) => {
    const token = tokenFromPayload(raw);
    if (!token) { setBad(true); return; }
    if (sent.current) return;
    sent.current = true;
    router.push(`/q/${encodeURIComponent(token)}`);
  }, [router]);
  return (
    <>
      <QrScanner onResult={onResult} onClose={() => router.push("/inspect/instructions")} hint={hint} errorText={errorText} closeText={closeText} />
      {bad && <p role="alert" className="fixed inset-x-4 bottom-24 z-[60] rounded-xl bg-nok p-3 text-center font-semibold text-white">{unknown}</p>}
    </>
  );
}
