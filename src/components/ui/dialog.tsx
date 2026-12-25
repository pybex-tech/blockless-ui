"use client";

import { X } from "lucide-react";
import { AlertDialog, Dialog as Radix } from "radix-ui";
import { useLayoutEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Button } from "./button";

/** Open or closed. Next.js keeps earlier pages in memory, so this also closes when the page is left. */
export function useOpen() {
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => () => setOpen(false), []);
  return [open, setOpen] as const;
}

const OVERLAY = "fixed inset-0 z-40 bg-ink/45";
const PANEL = "pop fixed z-50 flex flex-col bg-white shadow-float outline-none max-sm:inset-x-0 max-sm:bottom-0 max-sm:max-h-[92dvh] max-sm:rounded-t-[22px] sm:top-1/2 sm:left-1/2 sm:max-h-[88dvh] sm:w-[min(32rem,calc(100vw-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[22px]";

/** Slides up from the bottom on phones, sits in the middle on larger screens. */
export function Dialog({ open, onOpenChange, title, about, children, className }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; about?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <Radix.Root open={open} onOpenChange={onOpenChange}>
      <Radix.Portal>
        <Radix.Overlay className={OVERLAY} />
        <Radix.Content className={cn(PANEL, className)} {...(about ? {} : { "aria-describedby": undefined })}>
          <div className="flex items-start gap-4 px-6 pt-5 pb-3">
            <div className="min-w-0 flex-1 pt-1.5">
              <Radix.Title className="text-xl">{title}</Radix.Title>
              {about && <Radix.Description className="mt-1 text-[15px] text-muted">{about}</Radix.Description>}
            </div>
            <Radix.Close aria-label="Close" className="flex size-11 shrink-0 items-center justify-center rounded-control bg-page hover:bg-line">
              <X aria-hidden className="size-5" />
            </Radix.Close>
          </div>
          <div className="min-h-0 overflow-y-auto px-6 pt-1 pb-6">{children}</div>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}

/** Asks before something that can't easily be undone. `onConfirm` closes it by calling onOpenChange. */
export function Confirm({ open, onOpenChange, title, children, action, busy, onConfirm, error }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; children: ReactNode; action: string; busy?: boolean; onConfirm: () => void; error?: ReactNode;
}) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={OVERLAY} />
        <AlertDialog.Content className={cn(PANEL, "gap-4 p-6 sm:w-[min(27rem,calc(100vw-2rem))]")}>
          <AlertDialog.Title className="text-xl">{title}</AlertDialog.Title>
          <AlertDialog.Description asChild><div className="text-muted">{children}</div></AlertDialog.Description>
          {error}
          <div className="mt-2 flex flex-wrap justify-end gap-2 max-sm:flex-col-reverse">
            <AlertDialog.Cancel asChild><Button look="secondary">Keep it as it is</Button></AlertDialog.Cancel>
            <Button look="danger" busy={busy} onClick={onConfirm}>{action}</Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
