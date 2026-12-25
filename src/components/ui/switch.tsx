"use client";

import { Switch as Radix } from "radix-ui";
import { useId, type ReactNode } from "react";

export function SwitchRow({ label, about, checked, onChange, disabled }: {
  label: string; about?: ReactNode; checked: boolean; onChange: (on: boolean) => void; disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex min-h-14 items-center gap-4 py-2.5">
      <label htmlFor={id} className="min-w-0 flex-1">
        <span className="block font-semibold">{label}</span>
        {about && <span id={`${id}-about`} className="block text-sm text-muted">{about}</span>}
      </label>
      <Radix.Root id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} aria-describedby={about ? `${id}-about` : undefined}
        className="relative h-8 w-13 shrink-0 rounded-full bg-edge transition-colors disabled:opacity-50 data-[state=checked]:bg-blue">
        <Radix.Thumb className="block size-6 translate-x-1 rounded-full bg-white transition-transform data-[state=checked]:translate-x-6" />
      </Radix.Root>
    </div>
  );
}
