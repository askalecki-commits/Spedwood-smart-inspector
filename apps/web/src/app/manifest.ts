import type { MetadataRoute } from "next";

/** Lets users add the inspection view to the iPhone/Android home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SPEDWOOD Smart Inspector",
    short_name: "SPEDWOOD",
    start_url: "/",
    display: "standalone",
    background_color: "#1f2933",
    theme_color: "#1f2933",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
