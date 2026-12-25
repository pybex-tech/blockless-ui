"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import type { LocalDate } from "@/lib/api";
import { addDays, startOfWeek, WEEK } from "@/lib/dates";
import { cn } from "@/lib/cn";
import { longDay, monthOf } from "@/lib/format";
import { IconButton } from "@/components/ui/button";

const LETTERS = WEEK.map((day) => day[0] + day.slice(1, 3).toLowerCase());
const firstOf = (day: LocalDate) => `${day.slice(0, 7)}-01`;

/** A month with a dot on every day that has something. Later days than today can't be chosen. */
export function DayPicker({ month, onMonth, chosen, onChoose, today, marked }: {
  month: LocalDate; onMonth: (month: LocalDate) => void; chosen: LocalDate | null; onChoose: (day: LocalDate | null) => void; today: LocalDate; marked: Set<LocalDate>;
}) {
  const start = startOfWeek(firstOf(month));
  const days = Array.from({ length: 42 }, (_, index) => addDays(start, index)).filter((day, index, all) => index < 35 || all[35].startsWith(month.slice(0, 7)));
  const next = firstOf(addDays(firstOf(month), 31));
  return (
    <div className="card p-4">
      <div className="mb-2 flex items-center justify-between">
        <IconButton icon={ChevronLeft} label="Earlier month" onClick={() => onMonth(firstOf(addDays(firstOf(month), -1)))} />
        <h2 aria-live="polite" className="text-base">{monthOf(month)}</h2>
        <IconButton icon={ChevronRight} label="Later month" disabled={next > today} onClick={() => onMonth(next)} />
      </div>
      <div aria-hidden className="grid grid-cols-7 text-center text-sm text-muted">{LETTERS.map((day) => <span key={day} className="py-1">{day}</span>)}</div>
      <div className="grid grid-cols-7">
        {days.map((day) => (
          <button key={day} type="button" disabled={day > today} aria-pressed={day === chosen} aria-label={`${longDay(day)}${marked.has(day) ? ", has updates" : ""}`}
            onClick={() => onChoose(day === chosen ? null : day)}
            className={cn("relative mx-auto flex size-11 items-center justify-center rounded-control text-[15px] font-medium hover:bg-page disabled:text-edge/60 disabled:hover:bg-transparent aria-pressed:bg-ink aria-pressed:text-white",
              !day.startsWith(month.slice(0, 7)) && "text-edge", day === today && "font-bold text-blue ring-2 ring-blue-soft ring-inset")}>
            {Number(day.slice(8))}
            {marked.has(day) && <span className={cn("absolute bottom-1.5 size-1.5 rounded-full", day === chosen ? "bg-white" : "bg-coral")} />}
          </button>
        ))}
      </div>
    </div>
  );
}
