"use client";

import dynamic from "next/dynamic";
import type { PersonLocation } from "@/lib/api";
import { Skeleton } from "@/components/ui/states";

export type PeopleMapProps = { people: PersonLocation[]; chosen?: string | null; onChoose?: (id: string) => void; className?: string };

const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY;
/** Without a key the pages leave the map out and still say where people are. */
export const hasMap = Boolean(apiKey);

const Loaded = dynamic(() => import("./people-map"), { ssr: false, loading: () => <Skeleton className="absolute inset-0 rounded-none" /> });

/** The map's code is only loaded on pages that show one. */
export function LazyMap(props: PeopleMapProps) {
  return apiKey ? <Loaded apiKey={apiKey} {...props} /> : null;
}
