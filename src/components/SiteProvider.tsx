"use client";

import { createContext, use } from "react";
import { DEFAULT_SITE, type Site } from "@/config/site";

const SiteContext = createContext<Site>(DEFAULT_SITE);

/** Gives client components the live (admin-edited) site details. Rendered once in the root layout. */
export function SiteProvider({ site, children }: { site: Site; children: React.ReactNode }) {
  return <SiteContext value={site}>{children}</SiteContext>;
}

export const useSite = () => use(SiteContext);
