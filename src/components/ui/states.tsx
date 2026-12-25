"use client";

import { CloudOff, Lock, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/cn";
import { Button } from "./button";

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("rounded-card bg-line/70 motion-safe:animate-pulse", className)} />;
}

export function Loading({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-3">
      {Array.from({ length: rows }, (_, index) => <Skeleton key={index} className={cn("h-24", className)} />)}
    </div>
  );
}

export function Empty({ icon: Icon, title, children, action, className, wholePage }: { icon: LucideIcon; title: string; children?: ReactNode; action?: ReactNode; className?: string; wholePage?: boolean }) {
  const Title = wholePage ? "h1" : "h2";
  return (
    <div className={cn("card flex flex-col items-center gap-2 px-6 py-12 text-center", className)}>
      <span className="mb-2 flex size-14 items-center justify-center rounded-[18px] bg-blue-tint text-blue"><Icon aria-hidden className="size-7" /></span>
      <Title className="text-lg">{title}</Title>
      {children && <p className="max-w-sm text-muted">{children}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

/** Shown in place of something that couldn't be loaded. */
export function Failed({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  if (error instanceof ApiError && error.status === 403) {
    return <Empty icon={Lock} title="You can't open this">{error.message}.</Empty>;
  }
  const gone = error instanceof ApiError && error.status === 404;
  return (
    <Empty icon={CloudOff} title={gone ? error.message : "This didn't load"} action={!gone && onRetry && <Button look="secondary" onClick={onRetry}>Try again</Button>}>
      {gone ? "It may have been removed, or you may not have access to it." : `${messageOf(error)}.`}
    </Empty>
  );
}

export const messageOf = (error: unknown) => (error instanceof ApiError ? error.message : "Something went wrong");

/** What went wrong with a form. A change someone else made first gets a way to load it. */
export function FormError({ error, onReload }: { error: unknown; onReload?: () => void }) {
  if (!error) return null;
  const stale = error instanceof ApiError && error.code === "STALE_VERSION";
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-control bg-coral-tint px-4 py-3 text-[15px] font-medium text-red">
      <span className="min-w-0 flex-1">{stale ? "Someone else changed this first. Load the latest version, then make your change again." : `${messageOf(error)}.`}</span>
      {stale && onReload && <Button look="secondary" size="sm" onClick={onReload}>Load the latest</Button>}
    </div>
  );
}
