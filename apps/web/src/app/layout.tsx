import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "SPEDWOOD Smart Inspector", template: "%s · SPEDWOOD Smart Inspector" },
  description: "Instrukcje, obchody zakładu, punkty kontrolne QR, audyty i działania naprawcze",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1f2933" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const c = await cookies();
  const theme = c.get("ssi_theme")?.value;
  const lang = c.get("ssi_lang")?.value ?? "pl";
  return (
    <html lang={lang} className={theme === "dark" ? "dark" : undefined} suppressHydrationWarning>
      <head>
        {theme !== "dark" && theme !== "light" && (
          // follow OS preference when the user chose "system"
          <script
            dangerouslySetInnerHTML={{
              __html: "if(window.matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.classList.add('dark')",
            }}
          />
        )}
      </head>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
