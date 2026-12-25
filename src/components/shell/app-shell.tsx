"use client";

import { useQuery } from "@tanstack/react-query";
import { LogOut, Menu as MenuIcon, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { ROLE } from "@/lib/format";
import { meQuery, organisationQuery, useAction, useMe, useOrganisation } from "@/lib/hooks";
import { loadPage } from "@/lib/session";
import { Avatar, Logo } from "../bits";
import { Button } from "../ui/button";
import { Menu, type MenuItem } from "../ui/menu";
import { Failed, Skeleton } from "../ui/states";
import { createItems, NAV, PROFILE, TABS, type NavItem } from "./nav";

export function AppShell({ children }: { children: ReactNode }) {
  const me = useQuery(meQuery);
  const organisation = useQuery(organisationQuery);
  const error = me.error ?? organisation.error;
  if (error && !(me.data && organisation.data)) {
    return <div className="mx-auto max-w-lg px-5 py-24"><Failed error={error} onRetry={() => { void me.refetch(); void organisation.refetch(); }} /></div>;
  }
  return me.data && organisation.data ? <Frame>{children}</Frame> : <ShellSkeleton />;
}

export const signOut = () => api.auth.signOut();

function Frame({ children }: { children: ReactNode }) {
  const me = useMe();
  const organisation = useOrganisation();
  const pathname = usePathname();
  const unread = useQuery({ queryKey: ["notifications", "unread"], queryFn: () => api.notifications.list({ limit: 1 }), refetchInterval: 30_000 }).data?.unreadCount ?? 0;
  const leave = useAction(signOut, { onDone: () => loadPage("/sign-in") });
  const nav = NAV.filter((item) => item.roles.includes(me.role));
  const tabs = TABS[me.role === "EMPLOYEE" ? "employee" : "lead"].map((href) => [...nav, PROFILE].find((item) => item.href === href)!);
  const isOn = (item: NavItem) => pathname === item.href || (pathname.startsWith(`${item.href}/`) && !pathname.endsWith("/new"));
  const more: MenuItem[] = [
    ...[...nav, PROFILE].filter((item) => !tabs.includes(item)).map(({ href, label, icon }) => ({ href, label, icon })),
    { label: "Sign out", icon: LogOut, onSelect: () => leave.mutate() },
  ];

  return (
    <div className="lg:pl-66">
      <a href="#content" className="sr-only z-50 rounded-control bg-ink px-4 py-3 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to the page</a>

      {/* Larger screens: everything in a sidebar */}
      <aside className="fixed inset-y-0 left-0 flex w-66 flex-col gap-5 overflow-y-auto bg-white px-4 py-5 max-lg:hidden">
        <Link href="/" className="rounded-control px-2"><Logo /></Link>
        <Menu align="start" items={createItems(me.role)} trigger={<Button icon={Plus} className="w-full">New</Button>} />
        <nav aria-label="Main" className="flex flex-col gap-1">
          {nav.map((item) => (
            <Link key={item.href} href={item.href} aria-current={isOn(item) ? "page" : undefined}
              className="flex min-h-11 items-center gap-3 rounded-control px-3 text-[15px] font-medium transition-colors hover:bg-page aria-[current=page]:bg-blue-tint aria-[current=page]:font-semibold aria-[current=page]:text-blue">
              <item.icon aria-hidden className="size-5" />
              <span className="flex-1">{item.label}</span>
              {item.href === "/notifications" && unread > 0 && <Unread count={unread} />}
            </Link>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-3">
          <p className="px-3 text-sm text-muted">{organisation.name}</p>
          <Link href="/profile" aria-current={isOn(PROFILE) ? "page" : undefined} className="flex items-center gap-3 rounded-[16px] bg-page p-2.5 hover:bg-line aria-[current=page]:bg-blue-tint">
            <Avatar person={me} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold">{me.name}</span>
              <span className="block text-sm text-muted">{ROLE[me.role]}</span>
            </span>
          </Link>
        </div>
      </aside>

      {/* Phones and tablets: a bar at the top, and tabs at the bottom as in the mobile app */}
      <header className="sticky top-0 z-30 flex items-center justify-between bg-white px-5 py-2.5 lg:hidden">
        <Link href="/"><Logo /></Link>
        <Menu items={more} trigger={<button type="button" aria-label="Menu" className="flex size-11 items-center justify-center rounded-control bg-page"><MenuIcon aria-hidden className="size-5" /></button>} />
      </header>

      <main id="content" className="mx-auto w-full max-w-6xl px-5 pt-6 pb-32 sm:px-8 lg:pt-9 lg:pb-24">{children}</main>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-white px-2 pb-[env(safe-area-inset-bottom)] lg:hidden">
        <Tab item={tabs[0]} on={isOn(tabs[0])} />
        <Tab item={tabs[1]} on={isOn(tabs[1])} />
        <div className="flex items-center justify-center">
          <Menu align="center" side="top" items={createItems(me.role)}
            trigger={<button type="button" aria-label="New" className="flex size-13 items-center justify-center rounded-[18px] bg-blue text-white"><Plus aria-hidden className="size-6" strokeWidth={2.6} /></button>} />
        </div>
        <Tab item={tabs[2]} on={isOn(tabs[2])} unread={tabs[2].href === "/notifications" ? unread : 0} />
        <Tab item={tabs[3]} on={isOn(tabs[3])} unread={tabs[3].href === "/notifications" ? unread : 0} />
      </nav>
    </div>
  );
}

function Tab({ item, on, unread = 0 }: { item: NavItem; on: boolean; unread?: number }) {
  return (
    <Link href={item.href} aria-current={on ? "page" : undefined} className="relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-control text-[13px] font-semibold text-muted aria-[current=page]:text-blue">
      <item.icon aria-hidden className="size-6" />{item.short ?? item.label}
      {unread > 0 && <Unread count={unread} className="absolute top-1.5 left-1/2 ml-1.5" />}
    </Link>
  );
}

function Unread({ count, className }: { count: number; className?: string }) {
  return (
    <span className={cn("inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-coral px-1.5 text-xs font-bold text-ink", className)}>
      {count > 99 ? "99+" : count}<span className="sr-only"> not read</span>
    </span>
  );
}

export function ShellSkeleton() {
  return (
    <div className="lg:pl-66" role="status" aria-label="Loading">
      <div className="fixed inset-y-0 left-0 w-66 bg-white px-6 py-5 max-lg:hidden"><Logo /></div>
      <div className="bg-white px-5 py-3.5 lg:hidden"><Logo /></div>
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 pt-9 sm:px-8">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-32" />
        <Skeleton className="h-64" />
      </div>
    </div>
  );
}
