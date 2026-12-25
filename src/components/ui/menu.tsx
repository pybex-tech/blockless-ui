"use client";

import type { LucideIcon } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { DropdownMenu } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useOpen } from "./dialog";

export type MenuItem = { label: string; icon: LucideIcon; danger?: boolean } & ({ href: Route } | { onSelect: () => void });

const ITEM = "flex min-h-11 w-full items-center gap-3 rounded-chip px-3 text-[15px] font-medium outline-none data-highlighted:bg-page";

export function Menu({ trigger, items, align = "end", side }: { trigger: ReactNode; items: MenuItem[]; align?: "start" | "center" | "end"; side?: "top" | "bottom" }) {
  const [open, setOpen] = useOpen();
  return (
    <DropdownMenu.Root open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align={align} side={side} sideOffset={8} collisionPadding={12} className="pop z-50 min-w-56 rounded-[16px] bg-white p-1.5 shadow-float">
          {items.map((item) => {
            const content = <><item.icon aria-hidden className="size-5" />{item.label}</>;
            const className = cn(ITEM, item.danger && "text-red");
            return "href" in item
              ? <DropdownMenu.Item key={item.label} asChild><Link href={item.href} className={className}>{content}</Link></DropdownMenu.Item>
              : <DropdownMenu.Item key={item.label} onSelect={item.onSelect} className={cn(className, "cursor-pointer")}>{content}</DropdownMenu.Item>;
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
