import type { NextConfig } from "next";
import path from "node:path";

// The admin panel is fully dynamic (every page depends on the signed-in user and RLS),
// so Cache Components / partial prefetching are disabled on purpose.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), geolocation=(), microphone=(self)" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  cacheComponents: false,
  // Tailwind CSS v4 through its Turbopack loader (without this rule no utility classes are generated)
  turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"] } } },
  output: "standalone",
  // trace from this app (not the monorepo root) so the standalone bundle is .next/standalone/server.js
  outputFileTracingRoot: path.join(import.meta.dirname),
  serverExternalPackages: ["pdf-lib", "@pdf-lib/fontkit"],
  outputFileTracingIncludes: {
    "/api/**/*": ["./node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf", "./node_modules/dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf"],
  },
  experimental: { serverActions: { bodySizeLimit: "20mb" } },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
