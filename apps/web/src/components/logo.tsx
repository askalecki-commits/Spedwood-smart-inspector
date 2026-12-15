/**
 * Placeholder wordmark. Replace with the official SPEDWOOD logo:
 * upload it in Settings (used in PDFs/labels) and/or put the SVG in public/logo.svg.
 */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-extrabold tracking-wide ${className}`}>
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
        <rect x="2" y="6" width="28" height="5" rx="1" fill="currentColor" opacity=".95" />
        <rect x="2" y="21" width="28" height="5" rx="1" fill="currentColor" opacity=".95" />
        <rect x="4" y="11" width="5" height="10" fill="currentColor" opacity=".6" />
        <rect x="13.5" y="11" width="5" height="10" fill="currentColor" opacity=".6" />
        <rect x="23" y="11" width="5" height="10" fill="currentColor" opacity=".6" />
      </svg>
      <span>SPEDWOOD <span className="font-semibold opacity-80">Smart Inspector</span></span>
    </span>
  );
}
