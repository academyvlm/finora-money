"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { adminLogout } from "@/app/actions";
import { LogoMark } from "../Logo";
import { ExternalLink, Inbox, LogOut, Menu, Settings, Shield, Users, X } from "../icons";

const NAV = [
  { href: "/admin", label: "Customers", icon: Users },
  { href: "/admin/applications", label: "Applications", icon: Inbox },
  { href: "/admin/security", label: "Security", icon: Shield },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "A";

export function AdminSidebar({ name, email }: { name: string; email: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(`${href}/`));

  const brand = (
    <Link href="/admin" className="flex items-center gap-2.5" onClick={() => setOpen(false)}>
      <LogoMark className="size-8 shrink-0 text-brand-600" />
      <span className="font-heading text-[16px] font-bold tracking-[-0.02em] whitespace-nowrap text-ink">Finora Money</span>
      <span className="rounded-md bg-brand-50 px-1.5 py-0.5 text-[10.5px] font-semibold tracking-wide text-brand-700 uppercase">Admin</span>
    </Link>
  );

  const nav = (
    <nav aria-label="Admin" className="space-y-1">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = isActive(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={() => setOpen(false)}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14.5px] font-medium transition-colors ${
              active ? "bg-brand-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100 hover:text-ink"
            }`}
          >
            <Icon className="size-[18px]" />
            {label}
          </Link>
        );
      })}
    </nav>
  );

  const account = (
    <div className="space-y-3 border-t border-line pt-4">
      <a
        href="/"
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-3 rounded-lg px-3 py-2 text-[14px] font-medium text-slate-600 hover:bg-slate-100 hover:text-ink"
      >
        <ExternalLink className="size-[18px]" /> View website
      </a>
      <div className="flex items-center gap-3 rounded-xl bg-paper px-3 py-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-600 text-[13px] font-bold text-white">{initials(name)}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] font-semibold text-ink">{name}</span>
          <span className="block truncate text-[12px] text-muted">{email}</span>
        </span>
        <form action={adminLogout}>
          <button title="Log out" aria-label="Log out" className="grid size-8 place-items-center rounded-lg text-slate-500 hover:bg-white hover:text-red-600">
            <LogOut className="size-[18px]" />
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop */}
      <aside className="sticky top-0 hidden h-dvh flex-col gap-8 border-r border-line bg-white px-4 py-6 lg:flex">
        <div className="px-2">{brand}</div>
        <div className="flex-1">
          <p className="mb-2 px-3 text-[11px] font-semibold tracking-[0.08em] text-slate-400 uppercase">Menu</p>
          {nav}
        </div>
        {account}
      </aside>

      {/* Mobile */}
      <header className="sticky top-0 z-30 border-b border-line bg-white lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          {brand}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
            className="grid size-10 place-items-center rounded-lg text-ink hover:bg-slate-100"
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
        {open && <div className="space-y-4 border-t border-line px-4 pt-3 pb-4">{nav}{account}</div>}
      </header>
    </>
  );
}
