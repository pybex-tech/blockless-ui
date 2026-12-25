import type { Instant, LocalDate, LocalTime, NotificationPreferences, Role, TaskStatus } from "./api/types";
import { now } from "./clock";
import { dayIn, daysBetween } from "./dates";

const LOCALE = "en-IN";

export const ROLE: Record<Role, string> = { EMPLOYEE: "Employee", MANAGER: "Manager", ADMIN: "Admin" };
export const STATUS: Record<TaskStatus, string> = {
  PENDING: "Pending",
  ON_TRACK: "On track",
  BLOCKED: "Blocked",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};
export const TOPIC: Record<keyof NotificationPreferences, string> = {
  tasks: "Tasks", updates: "Updates", comments: "Comments", reminders: "Reminders", teams: "Microsoft Teams",
};

export const count = (number: number, one: string, many = `${one}s`) => `${number} ${number === 1 ? one : many}`;
export const firstName = (name: string) => name.split(" ")[0];
export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0].toUpperCase()).join("");

const inUtc = (day: LocalDate, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(LOCALE, { ...options, timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

/** Thu, 24 Dec */
export const shortDay = (day: LocalDate) => inUtc(day, { weekday: "short", day: "numeric", month: "short" });
/** Thursday, 24 December */
export const longDay = (day: LocalDate) => inUtc(day, { weekday: "long", day: "numeric", month: "long" });
export const monthOf = (day: LocalDate) => inUtc(day, { month: "long", year: "numeric" });

/** Today, Yesterday, or the date. */
export function relativeDay(day: LocalDate, today: LocalDate): string {
  const days = daysBetween(day, today);
  return days === 0 ? "Today" : days === 1 ? "Yesterday" : days === -1 ? "Tomorrow" : shortDay(day);
}

/** The same inside a sentence: "today", but still "Mon, 21 Dec". */
export const relativeDayInText = (day: LocalDate, today: LocalDate) =>
  relativeDay(day, today).replace(/^(Today|Yesterday|Tomorrow)$/, (word) => word.toLowerCase());

export const clockTime = (time: LocalTime) => {
  const [hours, minutes] = time.split(":").map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours < 12 ? "am" : "pm"}`;
};

export const timeOf = (at: Instant, zone: string) =>
  new Intl.DateTimeFormat(LOCALE, { hour: "numeric", minute: "2-digit", hour12: true, timeZone: zone }).format(new Date(at)).toLowerCase();

/** "2:05 pm" for today, "Yesterday, 5:12 pm" or "Mon, 21 Dec, 11:10 am" before that. */
export function dayAndTime(at: Instant, zone: string): string {
  const day = dayIn(zone, at);
  const today = dayIn(zone);
  return day === today ? timeOf(at, zone) : `${relativeDay(day, today)}, ${timeOf(at, zone)}`;
}

export function ago(at: Instant): string {
  const minutes = Math.max(0, Math.round((now().getTime() - Date.parse(at)) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${count(minutes, "minute")} ago`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${count(hours, "hour")} ago` : `${count(Math.round(hours / 24), "day")} ago`;
}

export const fileSize = (bytes: number) =>
  bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`;

/** +91 55501 04821 */
export const phoneNumber = (phone: string) => phone.replace(/^(\+91)(\d{5})(\d{5})$/, "$1 $2 $3");

/** What people type, with spaces or without +91, as the backend wants it. */
export function normalPhone(typed: string): string {
  const digits = typed.replace(/[\s()-]/g, "");
  return digits.startsWith("+") ? digits : `+91${digits.replace(/^0/, "")}`;
}
export const isPhone = (phone: string) => /^\+[1-9]\d{7,14}$/.test(phone);
