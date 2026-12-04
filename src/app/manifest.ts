import type { MetadataRoute } from "next";
import { SITE } from "@/config/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE.brand} – Personal Loan`,
    short_name: SITE.brand,
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0f4c8a",
    icons: [{ src: "/icon", sizes: "512x512", type: "image/png" }],
  };
}
