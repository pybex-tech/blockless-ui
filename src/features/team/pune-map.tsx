"use client";

import type { PersonLocation } from "@/lib/api";
import { cn } from "@/lib/cn";
import { ago } from "@/lib/format";
import { Avatar } from "@/components/bits";

/**
 * A drawing of Pune with real positions placed on it. It stands in for the map service until the backend is wired in,
 * so the demo sends nobody's position anywhere.
 */
const WEST = 73.7, EAST = 73.985, NORTH = 18.625, SOUTH = 18.475;
const across = (lng: number) => `${Math.min(96, Math.max(4, ((lng - WEST) / (EAST - WEST)) * 100))}%`;
const down = (lat: number) => `${Math.min(92, Math.max(12, ((NORTH - lat) / (NORTH - SOUTH)) * 100))}%`;

export function PuneMap({ people, chosen, onChoose, className }: { people: PersonLocation[]; chosen?: string | null; onChoose?: (id: string) => void; className?: string }) {
  const placed = people.filter((person) => person.state === "SHARING" && person.lat !== null && person.lng !== null);
  return (
    <div role="group" aria-label="Map of Pune" className={cn("relative overflow-hidden rounded-card bg-[#f1eee6]", className)}>
      <svg aria-hidden viewBox="0 0 1000 620" preserveAspectRatio="none" className="absolute inset-0 size-full">
        <path d="M60 390q90-70 190 0t110 100l-180 70-150-50zM700 40l220-30v170l-160 20zM470 470l120-30 60 90-110 50z" fill="#d3e6c8" />
        <g fill="none" stroke="#a9cfea" vectorEffect="non-scaling-stroke">
          <path d="M-20 90C130 130 170 250 360 270S560 370 720 345S880 400 1020 370" strokeWidth="24" />
          <path d="M470 290C450 400 380 460 400 640" strokeWidth="14" />
        </g>
        <g fill="none" stroke="#ffffff" strokeWidth="11">
          <path d="M-20 240L300 180L540 320L1020 285M130-20L300 180L250 440L330 640M540-20L540 320L640 640M-20 520L610 490L1020 535M840-20L810 300L880 640" />
        </g>
        <g fill="none" stroke="#ffffff" strokeWidth="5">
          <path d="M-20 350L270 360M300 90L540 135L1020 115M380 490L430 640M350 320L820 195M610 430L1020 450M180 60L160 320M700 340L720 520" />
        </g>
      </svg>
      {placed.map((person) => (
        <button key={person.id} type="button" disabled={!onChoose} onClick={() => onChoose?.(person.id)} aria-pressed={onChoose ? chosen === person.id : undefined}
          aria-label={`${person.name}, ${person.area ?? "place unknown"}${person.updatedAt ? `, ${ago(person.updatedAt)}` : ""}`}
          style={{ left: across(person.lng!), top: down(person.lat!) }}
          className={cn("group absolute flex -translate-x-1/2 -translate-y-[44px] flex-col items-center disabled:cursor-default", chosen === person.id && "z-10")}>
          <span className="rounded-[14px] bg-ink p-[3px] transition-transform group-aria-pressed:scale-120 group-aria-pressed:bg-blue"><Avatar person={person} className="size-9 rounded-[11px] text-[13px]" /></span>
          <span className="size-2.5 -translate-y-1.5 rotate-45 bg-ink group-aria-pressed:translate-y-[-3px] group-aria-pressed:bg-blue" />
          <span className="-mt-1 text-[13px] font-semibold whitespace-nowrap [text-shadow:0_0_3px_#f1eee6,0_0_3px_#f1eee6,0_0_4px_#f1eee6]">{person.area}</span>
        </button>
      ))}
      {!placed.length && <p className="absolute inset-0 m-auto h-fit w-fit rounded-control bg-white px-4 py-3 font-medium">Nobody is on the map right now</p>}
    </div>
  );
}
