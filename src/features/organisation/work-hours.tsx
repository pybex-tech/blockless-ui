"use client";

import { useState, type SubmitEvent } from "react";
import { api, type DayOfWeek, type Organisation } from "@/lib/api";
import { WEEK } from "@/lib/dates";
import { clockTime } from "@/lib/format";
import { useAction, useOrganisation } from "@/lib/hooks";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { FormError } from "@/components/ui/states";

export function WorkHours() {
  return <Form saved={useOrganisation()} />;
}

const fieldsOf = (organisation: Organisation) => ({
  name: organisation.name, timeZone: organisation.timeZone, workingDays: organisation.workingDays,
  workStartsAt: organisation.workStartsAt.slice(0, 5), workEndsAt: organisation.workEndsAt.slice(0, 5), reminderAt: organisation.reminderAt.slice(0, 5),
});

function Form({ saved }: { saved: Organisation }) {
  const [version, setVersion] = useState(saved.version);
  const [fields, setFields] = useState(() => fieldsOf(saved));
  const set = (change: Partial<typeof fields>) => setFields((now) => ({ ...now, ...change }));
  const start = (latest: Organisation) => { setVersion(latest.version); setFields(fieldsOf(latest)); };
  const save = useAction(() => api.organisation.change(version, fields), { quiet: true, done: "Settings saved", onDone: start });
  const reload = useAction(() => api.organisation.get(), { onDone: (latest) => { start(latest); save.reset(); } });
  const problems = {
    name: fields.name.trim() ? undefined : "Enter a name",
    days: fields.workingDays.length ? undefined : "Choose at least one working day",
    hours: fields.workStartsAt && fields.workEndsAt && fields.workStartsAt < fields.workEndsAt ? undefined : "Work must start before it ends",
    reminder: fields.reminderAt ? undefined : "Choose a time",
  };
  const toggle = (day: DayOfWeek, on: boolean) => set({ workingDays: WEEK.filter((one) => (one === day ? on : fields.workingDays.includes(one))) });

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!Object.values(problems).some(Boolean)) save.mutate();
  }
  return (
    <form noValidate onSubmit={submit} className="card flex max-w-3xl flex-col gap-6 p-5 sm:p-7">
      <TextField label="Organisation name" value={fields.name} maxLength={100} onChange={(event) => set({ name: event.target.value })} error={problems.name} />
      <fieldset>
        <legend className="mb-2 text-[15px] font-semibold">Working days</legend>
        <div className="flex flex-wrap gap-2">
          {WEEK.map((day) => (
            <label key={day} className="relative flex min-h-12 min-w-14 items-center justify-center rounded-control border-2 border-line px-3 text-[15px] font-semibold has-checked:border-blue has-checked:bg-blue-tint has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue-mid">
              <input type="checkbox" checked={fields.workingDays.includes(day)} onChange={(event) => toggle(day, event.target.checked)} className="absolute inset-0 appearance-none outline-none" />
              {day[0] + day.slice(1, 3).toLowerCase()}
            </label>
          ))}
        </div>
        {problems.days && <p className="mt-2 text-sm font-medium text-red">{problems.days}</p>}
      </fieldset>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Work starts" type="time" value={fields.workStartsAt} onChange={(event) => set({ workStartsAt: event.target.value })} error={problems.hours} />
        <TextField label="Work ends" type="time" value={fields.workEndsAt} onChange={(event) => set({ workEndsAt: event.target.value })} hint="Location is only shared between these times." />
        <TextField label="Daily reminder" type="time" value={fields.reminderAt} onChange={(event) => set({ reminderAt: event.target.value })} error={problems.reminder}
          hint={fields.reminderAt ? `People without an update get a reminder at ${clockTime(fields.reminderAt)}.` : undefined} />
        <SelectField label="Time zone" value={fields.timeZone} onChange={(event) => set({ timeZone: event.target.value })}>
          {zones(fields.timeZone).map((zone) => <option key={zone} value={zone}>{zone.replaceAll("_", " ")}</option>)}
        </SelectField>
      </div>
      <FormError error={save.error} onReload={() => reload.mutate()} />
      <Button type="submit" busy={save.isPending || reload.isPending} className="sm:self-start">Save settings</Button>
    </form>
  );
}

/** Some browsers still list Asia/Kolkata under its old name, Asia/Calcutta. */
function zones(current: string): string[] {
  const all = Intl.supportedValuesOf("timeZone").map((zone) => (zone === "Asia/Calcutta" ? "Asia/Kolkata" : zone));
  return [...new Set([current, ...all])].sort();
}
