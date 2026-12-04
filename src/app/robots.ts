import type { MetadataRoute } from "next";
import { SITE } from "@/config/site";
import { demoMode } from "@/lib/demo";

export default function robots(): MetadataRoute.Robots {
  if (demoMode()) return { rules: { userAgent: "*", disallow: "/" } }; // keep the demo out of search results
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/dashboard", "/admin"] },
    sitemap: `${SITE.url}/sitemap.xml`,
    host: SITE.url,
  };
}
