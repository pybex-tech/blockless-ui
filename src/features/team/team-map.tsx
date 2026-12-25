"use client";

import { useQuery } from "@tanstack/react-query";
import { MapPinned, Phone, UserRound } from "lucide-react";
import { useState } from "react";
import { api, type PersonLocation } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useFilters, useProjects, useZone } from "@/lib/hooks";
import { Avatar, PageHeader, Tag } from "@/components/bits";
import { ButtonLink } from "@/components/ui/button";
import { FilterSelect } from "@/components/ui/field";
import { Empty, Failed, Skeleton } from "@/components/ui/states";
import { hasMap, LazyMap } from "./lazy-map";
import { locationText } from "./location-text";

const ORDER = { SHARING: 0, NO_POSITION: 1, OFF: 2, OUTSIDE_WORK_HOURS: 3 };
const LABEL = { SHARING: null, NO_POSITION: "Waiting", OFF: "Off", OUTSIDE_WORK_HOURS: "Not working" };

export function TeamMap() {
  const [filters, setFilters] = useFilters("project");
  const [chosen, setChosen] = useState<string | null>(null);
  const zone = useZone();
  const projects = useProjects();
  const team = useQuery({ queryKey: ["location", "team", filters.project], queryFn: () => api.location.team(filters.project || undefined), refetchInterval: 60_000 });
  const people = team.data?.people.toSorted((a, b) => ORDER[a.state] - ORDER[b.state]) ?? [];

  return (
    <>
      <PageHeader title="Team map" about={team.data && `${team.data.sharing} of ${team.data.total} sharing now`} actions={
        <FilterSelect label="Project" value={filters.project} onChange={(event) => setFilters({ project: event.target.value })} className="w-56">
          <option value="">All projects</option>
          {projects.data?.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
        </FilterSelect>
      } />
      {team.isPending ? <Skeleton className="h-[60dvh]" /> : !team.data ? <Failed error={team.error} onRetry={team.refetch} />
        : !people.length ? <Empty icon={MapPinned} title="Nobody to show">There is nobody from your team on this project.</Empty> : (
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
            {hasMap ? <LazyMap people={people} chosen={chosen} onChoose={(id) => setChosen(id === chosen ? null : id)} className="aspect-square max-h-[60dvh] w-full sm:aspect-[16/10] lg:sticky lg:top-9 lg:aspect-auto lg:h-[calc(100dvh-11rem)] lg:max-h-[46rem]" />
              : <Empty icon={MapPinned} title="The map isn't set up yet">Whoever runs this site has to add a Google Maps key. The list shows where people are without it.</Empty>}
            <ul className="card overflow-hidden">
              {people.map((person) => <Row key={person.id} person={person} zone={zone} on={chosen === person.id} onChoose={() => setChosen(person.id === chosen ? null : person.id)} />)}
            </ul>
          </div>
        )}
    </>
  );
}

function Row({ person, zone, on, onChoose }: { person: PersonLocation; zone: string; on: boolean; onChoose: () => void }) {
  const contact = useQuery({ queryKey: ["people", person.id], queryFn: () => api.people.get(person.id), enabled: on });
  return (
    <li className={cn("border-b border-line last:border-0", on && "bg-blue-tint")}>
      <button type="button" aria-expanded={on} onClick={onChoose} className="flex min-h-17 w-full items-center gap-3 px-4 py-2.5 text-left">
        <Avatar person={person} className={cn(person.state !== "SHARING" && "opacity-60")} />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{person.name}</span>
          <span className="block text-sm text-muted">{locationText(person, zone)}</span>
        </span>
        {LABEL[person.state] && <Tag>{LABEL[person.state]}</Tag>}
      </button>
      {on && (
        <div className="flex flex-wrap gap-2 px-4 pb-4">
          <ButtonLink href={`/people/${person.id}`} look="secondary" size="sm" icon={UserRound}>Open</ButtonLink>
          {contact.data && <a href={`tel:${contact.data.phone}`} className="inline-flex min-h-10 items-center gap-2 rounded-control bg-white px-3.5 text-[15px] font-semibold ring-1 ring-line ring-inset hover:bg-page"><Phone aria-hidden className="size-5" />Call</a>}
          {person.accuracyMetres !== null && <p className="w-full text-sm text-muted">Accurate to about {Math.round(person.accuracyMetres)} metres</p>}
        </div>
      )}
    </li>
  );
}
