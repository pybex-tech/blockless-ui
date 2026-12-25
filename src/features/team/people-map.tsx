"use client";

import { AdvancedMarker, APILoadingStatus, APIProvider, Map, useApiLoadingStatus, useMap } from "@vis.gl/react-google-maps";
import { useEffect, useRef } from "react";
import type { PersonLocation } from "@/lib/api";
import { cn } from "@/lib/cn";
import { ago } from "@/lib/format";
import { Avatar } from "@/components/bits";
import type { PeopleMapProps } from "./lazy-map";

type Placed = PersonLocation & { lat: number; lng: number };

/** Area names come from Google, and its terms only allow them on a Google map or without a map. So don't swap the map alone. */
export default function PeopleMap({ apiKey, className, ...props }: PeopleMapProps & { apiKey: string }) {
  return (
    <div role="group" aria-label="Map" className={cn("relative overflow-hidden rounded-card bg-line", className)}>
      <APIProvider apiKey={apiKey}><Contents {...props} /></APIProvider>
    </div>
  );
}

function Contents({ people, chosen, onChoose }: Omit<PeopleMapProps, "className">) {
  const status = useApiLoadingStatus();
  const placed = people.filter((person): person is Placed => person.state === "SHARING" && person.lat !== null && person.lng !== null);
  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) return <Note>The map didn&apos;t load</Note>;
  if (!placed.length) return <Note>Nobody is on the map right now</Note>;
  return (
    <Map mapId={process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID"} defaultCenter={placed[0]} defaultZoom={14} disableDefaultUI zoomControl clickableIcons={false} gestureHandling="cooperative">
      <Focus placed={placed} chosen={chosen} />
      {placed.map((person) => (
        <AdvancedMarker key={person.id} position={person} zIndex={chosen === person.id ? 1 : 0} onClick={onChoose && (() => onChoose(person.id))}
          title={`${person.name}, ${person.area ?? "place unknown"}${person.updatedAt ? `, ${ago(person.updatedAt)}` : ""}`}>
          <span className="flex flex-col items-center">
            <span className={cn("rounded-[14px] p-[3px] transition-transform", chosen === person.id ? "scale-120 bg-blue" : "bg-ink")}><Avatar person={person} className="size-9 rounded-[11px] text-[13px]" /></span>
            <span className={cn("size-2.5 rotate-45", chosen === person.id ? "-translate-y-[3px] bg-blue" : "-translate-y-1.5 bg-ink")} />
          </span>
        </AdvancedMarker>
      ))}
    </Map>
  );
}

/** Shows everyone at first, and again when someone appears or leaves. New positions don't move the map under your hands. */
function Focus({ placed, chosen }: { placed: Placed[]; chosen?: string | null }) {
  const map = useMap();
  const latest = useRef(placed);
  useEffect(() => { latest.current = placed; }, [placed]);
  const who = placed.map((person) => person.id).sort().join();
  useEffect(() => {
    if (!map) return;
    if (latest.current.length === 1) {
      map.setCenter(latest.current[0]);
      map.setZoom(14);
      return;
    }
    const [lats, lngs] = [latest.current.map((person) => person.lat), latest.current.map((person) => person.lng)];
    map.fitBounds({ north: Math.max(...lats), south: Math.min(...lats), east: Math.max(...lngs), west: Math.min(...lngs) }, 72);
  }, [map, who]);
  useEffect(() => {
    const person = latest.current.find((one) => one.id === chosen);
    if (map && person) map.panTo(person);
  }, [map, chosen]);
  return null;
}

const Note = ({ children }: { children: React.ReactNode }) => <p className="absolute inset-0 m-auto h-fit w-fit rounded-control bg-white px-4 py-3 font-medium">{children}</p>;
