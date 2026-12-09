"use client";

import { usePathname } from "next/navigation";

/** Renders its children everywhere except the internal /admin pages (and any `alsoHide` paths). */
export function HideOnAdmin({ children, alsoHide = [] }: { children: React.ReactNode; alsoHide?: string[] }) {
  const path = usePathname();
  return path === "/admin" || path.startsWith("/admin/") || alsoHide.includes(path) ? null : children;
}
