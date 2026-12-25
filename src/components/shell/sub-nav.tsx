"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Tabs for a group of pages. */
export function SubNav({ label, items }: { label: string; items: { href: Route; label: string }[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="mb-6 flex gap-2 overflow-x-auto pb-1">
      {items.map((item) => (
        <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined}
          className="flex min-h-11 shrink-0 items-center rounded-control bg-white px-4 text-[15px] font-semibold ring-1 ring-line ring-inset hover:bg-page aria-[current=page]:bg-ink aria-[current=page]:text-white aria-[current=page]:ring-ink">
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
