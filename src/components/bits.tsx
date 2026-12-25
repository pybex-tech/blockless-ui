import { Ban, CircleCheck, CircleDot, Clock, SquareMinus, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { TaskStatus } from "@/lib/api";
import { cn } from "@/lib/cn";
import { initials, STATUS } from "@/lib/format";

/** The small pieces that appear everywhere: people, projects and statuses. */

const PEOPLE = ["bg-[#d5dcff]", "bg-[#e2d6ee]", "bg-[#cfe8df]", "bg-[#ffe2a0]", "bg-[#d9dbe3]", "bg-[#ffd3c2]"];
const PROJECTS = ["bg-yellow text-ink", "bg-green text-white", "bg-coral text-ink", "bg-blue text-white"];

/** Always the same colour for the same person or project. */
function pick(from: string[], id: string) {
  let sum = 225;
  for (const letter of id) sum = Math.imul(sum ^ letter.charCodeAt(0), 16_777_619) >>> 0;
  return from[((sum ^ (sum >>> 15)) >>> 0) % from.length];
}

const SIZE = { sm: "size-8 rounded-[10px] text-xs", md: "size-10 rounded-[13px] text-sm", lg: "size-16 rounded-[20px] text-xl" };

export function Avatar({ person, size = "md", className }: { person: { id: string; name: string }; size?: keyof typeof SIZE; className?: string }) {
  return (
    <span aria-hidden className={cn("inline-flex shrink-0 items-center justify-center font-bold text-ink", SIZE[size], pick(PEOPLE, person.id), className)}>
      {initials(person.name)}
    </span>
  );
}

export function Avatars({ people, most = 4 }: { people: { id: string; name: string }[]; most?: number }) {
  const rest = people.length - most;
  return (
    <span className="flex" title={people.map((person) => person.name).join(", ")}>
      <span className="sr-only">{people.map((person) => person.name).join(", ")}</span>
      {people.slice(0, most).map((person) => <Avatar key={person.id} person={person} size="sm" className="-ml-1.5 ring-2 ring-white first:ml-0" />)}
      {rest > 0 && <span aria-hidden className="-ml-1.5 inline-flex size-8 items-center justify-center rounded-[10px] bg-ink text-xs font-bold text-white ring-2 ring-white">+{rest}</span>}
    </span>
  );
}

export function ProjectTile({ project, size = "md", className }: { project: { id: string; name: string }; size?: keyof typeof SIZE; className?: string }) {
  return (
    <span aria-hidden className={cn("inline-flex shrink-0 items-center justify-center font-bold", SIZE[size], pick(PROJECTS, project.id), className)}>
      {project.name[0]?.toUpperCase()}
    </span>
  );
}

const STATUS_LOOK: Record<TaskStatus, [LucideIcon, string]> = {
  PENDING: [Clock, "bg-yellow-tint text-brown"],
  ON_TRACK: [CircleDot, "bg-blue-tint text-blue"],
  BLOCKED: [SquareMinus, "bg-coral-tint text-red"],
  COMPLETED: [CircleCheck, "bg-green-tint text-green"],
  CANCELLED: [Ban, "bg-page text-muted"],
};

export function StatusIcon({ status, className }: { status: TaskStatus; className?: string }) {
  const [Icon, look] = STATUS_LOOK[status];
  return <span aria-hidden className={cn("inline-flex size-8 shrink-0 items-center justify-center rounded-[10px]", look, className)}><Icon className="size-4.5" strokeWidth={2.4} /></span>;
}

export function StatusBadge({ status, className }: { status: TaskStatus; className?: string }) {
  const [Icon, look] = STATUS_LOOK[status];
  return (
    <span className={cn("inline-flex min-h-7 shrink-0 items-center gap-1.5 rounded-chip px-2.5 text-sm font-semibold whitespace-nowrap", look, className)}>
      <Icon aria-hidden className="size-4" strokeWidth={2.4} />{STATUS[status]}
    </span>
  );
}

export function Tag({ children, look = "plain", className }: { children: ReactNode; look?: "plain" | "blue" | "dark" | "yellow" | "red" | "green"; className?: string }) {
  const looks = {
    plain: "bg-page text-ink", blue: "bg-blue-tint text-blue", dark: "bg-ink text-white", yellow: "bg-yellow-tint text-brown", red: "bg-coral-tint text-red", green: "bg-green-tint text-green",
  };
  return <span className={cn("inline-flex min-h-7 shrink-0 items-center rounded-chip px-2.5 text-sm font-semibold whitespace-nowrap", looks[look], className)}>{children}</span>;
}

/** Page title, one line about it, and the page's main actions. */
export function PageHeader({ title, about, actions, lead }: { title: ReactNode; about?: ReactNode; actions?: ReactNode; lead?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-4">
      {lead}
      <div className="min-w-0 flex-1 basis-64">
        <h1 className="text-[26px] leading-tight wrap-anywhere sm:text-3xl">{title}</h1>
        {about && <div className="mt-1 text-muted">{about}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Section({ title, count, action, children, className }: { title: string; count?: number; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("flex flex-col gap-3", className)}>
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 className="text-lg">{title}{count !== undefined && <span className="ml-2 font-semibold text-muted">{count}</span>}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Logo({ className, light }: { className?: string; light?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 text-lg font-bold tracking-tight", light && "text-white", className)}>
      <svg aria-hidden viewBox="0 0 36 36" className="size-9">
        <path d="M4 11a8 8 0 0 1 8-8h12a8 8 0 0 1 8 8v9a8 8 0 0 1-8 8h-9l-7 6v-6.6A8 8 0 0 1 4 20z" fill={light ? "#ffffff" : "#1d3fd8"} />
        <path d="M12.5 15.8l4 4 7.5-8" fill="none" stroke={light ? "#1d3fd8" : "#ffffff"} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Daily Updates
    </span>
  );
}
