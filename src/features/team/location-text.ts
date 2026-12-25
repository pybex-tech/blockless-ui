import type { PersonLocation } from "@/lib/api";
import { ago, dayAndTime } from "@/lib/format";

/** One line about where someone is, or why that isn't known. */
export function locationText(location: PersonLocation, zone: string): string {
  switch (location.state) {
    case "SHARING": return `${[location.area, location.city].filter(Boolean).join(", ") || "Place unknown"} · ${location.updatedAt ? ago(location.updatedAt) : "just now"}`;
    case "NO_POSITION": return "Sharing is on, but no position has arrived yet";
    case "OUTSIDE_WORK_HOURS": return "Not working now";
    case "OFF": return location.changedAt ? `Turned location off at ${dayAndTime(location.changedAt, zone)}` : "Has never shared their location";
  }
}
