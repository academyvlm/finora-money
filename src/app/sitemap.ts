import type { MetadataRoute } from "next";
import { SITE } from "@/config/site";

const UPDATED = "2026-12-02";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE.url, lastModified: UPDATED, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE.url}/apply`, lastModified: UPDATED, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE.url}/emi-calculator`, lastModified: UPDATED, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE.url}/about`, lastModified: UPDATED, changeFrequency: "yearly", priority: 0.5 },
    { url: `${SITE.url}/contact`, lastModified: UPDATED, changeFrequency: "yearly", priority: 0.5 },
    { url: `${SITE.url}/raise-complaint`, lastModified: UPDATED, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE.url}/grievance-redressal`, lastModified: UPDATED, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE.url}/privacy-policy`, lastModified: UPDATED, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE.url}/terms`, lastModified: UPDATED, changeFrequency: "yearly", priority: 0.2 },
  ];
}
