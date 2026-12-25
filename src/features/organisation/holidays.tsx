"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarOff, CalendarPlus, ChevronLeft, ChevronRight, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { api, ApiError, type Holiday } from "@/lib/api";
import { longDay } from "@/lib/format";
import { useAction, useMe, useToday } from "@/lib/hooks";
import { canChangeOrganisation } from "@/lib/permissions";
import { cn } from "@/lib/cn";
import { Button, IconButton } from "@/components/ui/button";
import { Confirm, Dialog, useOpen } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { Empty, Failed, FormError, Loading } from "@/components/ui/states";

export function Holidays() {
  const mayChange = canChangeOrganisation(useMe());
  const today = useToday();
  const thisYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(thisYear);
  const [open, setOpen] = useOpen();
  const [editing, setEditing] = useState<Holiday | null>(null);
  const [removing, setRemoving] = useState<Holiday | null>(null);
  const holidays = useQuery({ queryKey: ["holidays", year], queryFn: () => api.calendar.holidays(year) });
  const remove = useAction((holiday: Holiday) => api.calendar.removeHoliday(holiday.date), { quiet: true, done: "Holiday removed", onDone: () => setRemoving(null) });
  const edit = (holiday: Holiday | null) => { setEditing(holiday); setOpen(true); };

  return (
    <div className="max-w-3xl">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1">
          <IconButton icon={ChevronLeft} label="Year before" disabled={year < thisYear} onClick={() => setYear(year - 1)} className="bg-white" />
          <h2 aria-live="polite" className="min-w-16 text-center text-lg">{year}</h2>
          <IconButton icon={ChevronRight} label="Year after" disabled={year > thisYear} onClick={() => setYear(year + 1)} className="bg-white" />
        </div>
        {mayChange && <Button icon={CalendarPlus} onClick={() => edit(null)} className="ml-auto">Add holiday</Button>}
      </div>
      <p className="mb-4 text-muted">On these days nobody gets a reminder, counts as missing an update, or shares their location.</p>
      {holidays.isPending ? <Loading rows={2} /> : !holidays.data ? <Failed error={holidays.error} onRetry={holidays.refetch} />
        : !holidays.data.items.length ? <Empty icon={CalendarOff} title={`No holidays in ${year}`} action={mayChange && <Button look="secondary" onClick={() => edit(null)}>Add holiday</Button>} /> : (
          <ul className="card px-5">
            {holidays.data.items.map((holiday) => (
              <li key={holiday.date} className={cn("flex min-h-17 items-center gap-3 border-b border-line last:border-0", holiday.date < today && "text-muted")}>
                <span className="min-w-0 flex-1"><span className="block font-semibold">{holiday.name}</span><span className="block text-sm text-muted">{longDay(holiday.date)}</span></span>
                {mayChange && holiday.date >= today && <>
                  <IconButton icon={Pencil} label={`Rename ${holiday.name}`} onClick={() => edit(holiday)} />
                  <IconButton icon={Trash2} label={`Remove ${holiday.name}`} onClick={() => { remove.reset(); setRemoving(holiday); }} className="-ml-3 text-red" />
                </>}
              </li>
            ))}
          </ul>
        )}
      <Dialog open={open} onOpenChange={setOpen} title={editing ? "Rename holiday" : "Add holiday"} about={editing ? longDay(editing.date) : undefined}>
        <HolidayForm holiday={editing} year={year} taken={holidays.data?.items ?? []} onDone={(saved) => { setOpen(false); setYear(Number(saved.date.slice(0, 4))); }} />
      </Dialog>
      <Confirm open={removing !== null} onOpenChange={(on) => !on && setRemoving(null)} title={`Remove ${removing?.name ?? "this holiday"}?`} action="Remove holiday" busy={remove.isPending} onConfirm={() => removing && remove.mutate(removing)} error={<FormError error={remove.error} />}>
        <p>{removing && longDay(removing.date)} becomes a normal day again, with reminders and location sharing if it is a working day.</p>
      </Confirm>
    </div>
  );
}

function HolidayForm({ holiday, year, taken, onDone }: { holiday: Holiday | null; year: number; taken: Holiday[]; onDone: (saved: Holiday) => void }) {
  const today = useToday();
  const [date, setDate] = useState(holiday?.date ?? "");
  const [name, setName] = useState(holiday?.name ?? "");
  const [tried, setTried] = useState(false);
  const save = useAction(() => api.calendar.setHoliday(date, name.trim()), { quiet: true, done: holiday ? "Holiday renamed" : "Holiday added", onDone });
  const same = !holiday && taken.find((one) => one.date === date);
  const last = `${Number(today.slice(0, 4)) + 1}-12-31`;
  const badDate = !date || date < today || date > last;
  return (
    <form noValidate className="flex flex-col gap-5" onSubmit={(event) => { event.preventDefault(); setTried(true); if (!badDate && name.trim()) save.mutate(); }}>
      {!holiday && <TextField label="Date" type="date" min={year > Number(today.slice(0, 4)) ? `${year}-01-01` : today} max={last} value={date} onChange={(event) => setDate(event.target.value)}
        error={tried && badDate ? "Choose a day from today to the end of next year" : undefined} hint={same ? `This replaces ${same.name}, which is on the same day.` : undefined} />}
      <TextField label="Name" value={name} maxLength={100} onChange={(event) => setName(event.target.value)} placeholder="Diwali" error={tried && !name.trim() ? "Enter a name" : save.error instanceof ApiError ? save.error.fields.name : undefined} />
      <FormError error={save.error} />
      <Button type="submit" busy={save.isPending}>{holiday ? "Rename" : "Add holiday"}</Button>
    </form>
  );
}
