"use client";
import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";

/**
 * Live camera QR scanner (getUserMedia + jsQR). There is deliberately no "choose image" option:
 * a check requires the code to be in front of the camera (see docs/SECURITY.md).
 */
export function QrScanner({ onResult, onClose, hint, errorText, closeText }: {
  onResult: (raw: string, at: Date) => void; onClose: () => void; hint: string; errorText: string; closeText: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    const tick = () => {
      if (stopped) return;
      const v = video.current;
      if (v && ctx && v.readyState >= 2 && v.videoWidth) {
        const scale = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
        canvas.width = Math.round(v.videoWidth * scale);
        canvas.height = Math.round(v.videoHeight * scale);
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
        if (code?.data) {
          stopped = true;
          onResult(code.data, new Date());
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    };

    const start = async () => {
      try {
        if (!navigator.mediaDevices) throw new Error("no camera API (HTTPS required)");
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (stopped) { s.getTracks().forEach((t) => t.stop()); return; }
        stream = s;
        if (video.current) { video.current.srcObject = s; await video.current.play().catch(() => {}); }
        raf = requestAnimationFrame(tick);
      } catch {
        setError(true);
      }
    };
    void start();

    return () => { stopped = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); };
  }, [onResult]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      <div className="relative flex-1 overflow-hidden">
        <video ref={video} playsInline muted autoPlay className="h-full w-full object-cover" />
        {!error && <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-2xl border-4 border-white/80" />}
        {error && <p className="absolute inset-0 flex items-center justify-center p-8 text-center text-lg">{errorText}</p>}
      </div>
      <p className="p-4 text-center">{hint}</p>
      <button type="button" onClick={onClose} className="m-4 mt-0 min-h-14 rounded-xl bg-white text-lg font-semibold text-black">{closeText}</button>
    </div>
  );
}
