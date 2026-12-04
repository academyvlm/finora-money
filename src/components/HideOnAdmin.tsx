"use client";

import { usePathname } from "next/navigation";

/** Renders its children everywhere except the internal /admin pages. */
export function HideOnAdmin({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return path === "/admin" || path.startsWith("/admin/") ? null : children;
}
