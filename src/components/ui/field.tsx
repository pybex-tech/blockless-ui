"use client";

import { ChevronDown, Search, X } from "lucide-react";
import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";

const BOX = "w-full rounded-control border-[1.5px] border-edge bg-white px-3.5 text-base text-ink aria-invalid:border-red disabled:border-line disabled:bg-page disabled:text-muted";

type FieldProps = { label: string; hint?: ReactNode; error?: string; optional?: boolean };

function Field({ id, label, hint, error, optional, children }: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-[15px] font-semibold">
        {label}{optional && <span className="font-normal text-muted"> (optional)</span>}
      </label>
      {children}
      {(error || hint) && <p id={`${id}-about`} className={cn("text-sm", error ? "font-medium text-red" : "text-muted")}>{error ?? hint}</p>}
    </div>
  );
}
const about = (id: string, { hint, error }: FieldProps) => ({ id, "aria-invalid": error ? true : undefined, "aria-describedby": hint || error ? `${id}-about` : undefined });

export function TextField({ label, hint, error, optional, className, ...rest }: FieldProps & ComponentProps<"input">) {
  const id = useId();
  const field = { label, hint, error, optional };
  return <Field id={id} {...field}><input {...rest} {...about(id, field)} className={cn(BOX, "min-h-12", className)} /></Field>;
}

export function TextArea({ label, hint, error, optional, className, rows = 3, ...rest }: FieldProps & ComponentProps<"textarea">) {
  const id = useId();
  const field = { label, hint, error, optional };
  return <Field id={id} {...field}><textarea rows={rows} {...rest} {...about(id, field)} className={cn(BOX, "py-3 leading-normal", className)} /></Field>;
}

export function SelectField({ label, hint, error, optional, className, children, ...rest }: FieldProps & ComponentProps<"select">) {
  const id = useId();
  const field = { label, hint, error, optional };
  return (
    <Field id={id} {...field}>
      <span className="relative block">
        <select {...rest} {...about(id, field)} className={cn(BOX, "min-h-12 appearance-none truncate pr-11", className)}>{children}</select>
        <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3.5 size-5 -translate-y-1/2 text-muted" />
      </span>
    </Field>
  );
}

/** A small select for filter rows. Its label is read out but not shown. */
export function FilterSelect({ label, className, children, ...rest }: { label: string } & ComponentProps<"select">) {
  return (
    <span className={cn("relative block", className)}>
      <select aria-label={label} {...rest} className="min-h-11 w-full appearance-none truncate rounded-control bg-white pr-10 pl-3.5 text-[15px] font-medium ring-1 ring-line ring-inset">
        {children}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4.5 -translate-y-1/2 text-muted" />
    </span>
  );
}

export function SearchBox({ label, value, onChange, className }: { label: string; value: string; onChange: (value: string) => void; className?: string }) {
  return (
    <span className={cn("relative block", className)}>
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted" />
      <input type="search" aria-label={label} placeholder={label} value={value} onChange={(event) => onChange(event.target.value)}
        className="min-h-11 w-full rounded-control bg-white pr-10 pl-11 text-base ring-1 ring-line ring-inset [&::-webkit-search-cancel-button]:hidden" />
      {value && (
        <button type="button" aria-label="Clear search" onClick={() => onChange("")} className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-chip text-muted hover:bg-page">
          <X aria-hidden className="size-4.5" />
        </button>
      )}
    </span>
  );
}

type Choice<V extends string> = { value: V; label: ReactNode; about?: ReactNode; disabled?: boolean };

/** Big tiles for picking one of a few things. */
export function ChoiceTiles<V extends string>({ label, value, onChange, choices, className, hint, error }: {
  label: string; value: V | null; onChange: (value: V) => void; choices: Choice<V>[]; className?: string; hint?: ReactNode; error?: string;
}) {
  const name = useId();
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-2 text-[15px] font-semibold">{label}</legend>
      <div className={cn("grid grid-cols-2 gap-2", className)}>
        {choices.map((choice) => (
          <label key={choice.value} className="relative flex min-h-12 items-center gap-2.5 rounded-control border-2 border-line bg-white px-3 py-2 text-[15px] font-semibold transition-colors has-checked:border-blue has-checked:bg-blue-tint has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue-mid has-disabled:opacity-50">
            <input type="radio" name={name} checked={value === choice.value} disabled={choice.disabled} onChange={() => onChange(choice.value)} className="absolute inset-0 appearance-none outline-none" />
            <span className="flex min-w-0 flex-col">
              <span className="flex min-w-0 items-center gap-2.5">{choice.label}</span>
              {choice.about && <span className="text-sm font-normal text-muted">{choice.about}</span>}
            </span>
          </label>
        ))}
      </div>
      {(error || hint) && <p className={cn("text-sm", error ? "font-medium text-red" : "text-muted")}>{error ?? hint}</p>}
    </fieldset>
  );
}

/** Filter chips. The chosen one is dark, as in the mobile design. */
export function Chips<V extends string>({ label, value, onChange, choices, className }: {
  label: string; value: V; onChange: (value: V) => void; choices: { value: V; label: ReactNode }[]; className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn("-my-1 flex gap-2 py-1 max-sm:-mx-5 max-sm:overflow-x-auto max-sm:px-5 max-sm:[scrollbar-width:none] sm:flex-wrap", className)}>
      {choices.map((choice) => (
        <button key={choice.value} type="button" aria-pressed={value === choice.value} onClick={() => onChange(choice.value)}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-control bg-white px-4 text-[15px] font-semibold ring-1 ring-line transition-colors ring-inset hover:bg-page aria-pressed:bg-ink aria-pressed:text-white aria-pressed:ring-ink">
          {choice.label}
        </button>
      ))}
    </div>
  );
}
