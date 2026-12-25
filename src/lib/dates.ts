import type { DayOfWeek, Instant, LocalDate, LocalTime } from "./api/types";
import { now } from "./clock";

const DAYS: DayOfWeek[] = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
export const WEEK: DayOfWeek[] = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];

/** Which day it is in this time zone at this moment. */
export function dayIn(zone: string, at: Date | Instant = now()): LocalDate {
  return new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(at));
}

/** The moment a clock on the wall in this time zone shows this date and time. */
export function instantAt(day: LocalDate, time: LocalTime, zone: string): Date {
  const asUtc = new Date(`${day}T${time.slice(0, 5)}:00Z`);
  const shown = new Date(asUtc.toLocaleString("en-US", { timeZone: zone }) + " UTC");
  return new Date(asUtc.getTime() - (shown.getTime() - asUtc.getTime()));
}

export function addDays(day: LocalDate, count: number): LocalDate {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

export function daysBetween(from: LocalDate, to: LocalDate): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export function dayOfWeek(day: LocalDate): DayOfWeek {
  return DAYS[new Date(`${day}T00:00:00Z`).getUTCDay()];
}

/** Monday of the week this day is in. */
export function startOfWeek(day: LocalDate): LocalDate {
  return addDays(day, -WEEK.indexOf(dayOfWeek(day)));
}
