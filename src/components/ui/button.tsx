import { LoaderCircle, type LucideIcon } from "lucide-react";
import Link, { type LinkProps } from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Look = "primary" | "secondary" | "quiet" | "danger" | "dark";
type Size = "md" | "sm";

const LOOKS: Record<Look, string> = {
  primary: "bg-blue text-white hover:bg-blue-dark",
  secondary: "bg-white text-ink ring-1 ring-inset ring-line hover:bg-page",
  quiet: "bg-transparent text-blue hover:bg-blue-tint",
  danger: "bg-red text-white hover:brightness-90",
  dark: "bg-ink text-white hover:brightness-125",
};
const SIZES: Record<Size, string> = { md: "min-h-12 px-5 text-base", sm: "min-h-10 px-3.5 text-[15px]" };

const look = (kind: Look, size: Size, className?: string) =>
  cn(
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-control font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50",
    LOOKS[kind], SIZES[size], className,
  );

type Shared = { look?: Look; size?: Size; icon?: LucideIcon; children?: ReactNode };

export function Button({ look: kind = "primary", size = "md", icon: Icon, busy, className, children, disabled, type = "button", ...rest }:
  Shared & { busy?: boolean } & ComponentProps<"button">) {
  return (
    <button {...rest} type={type} disabled={disabled || busy} aria-busy={busy || undefined} className={look(kind, size, className)}>
      {busy ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : Icon && <Icon aria-hidden className="size-5" />}
      {children}
    </button>
  );
}

export function ButtonLink<R>({ look: kind = "primary", size = "md", icon: Icon, className, children, ...rest }: Shared & LinkProps<R> & { className?: string; "aria-label"?: string }) {
  return (
    <Link {...rest} className={look(kind, size, className)}>
      {Icon && <Icon aria-hidden className="size-5" />}
      {children}
    </Link>
  );
}

export function IconButton({ icon: Icon, label, className, ...rest }: { icon: LucideIcon; label: string } & Omit<ComponentProps<"button">, "children">) {
  return (
    <button type="button" title={label} {...rest} aria-label={label}
      className={cn("inline-flex size-11 shrink-0 items-center justify-center rounded-control text-ink transition-colors hover:bg-page disabled:opacity-50", className)}>
      <Icon aria-hidden className="size-5" />
    </button>
  );
}
