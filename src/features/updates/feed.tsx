"use client";

import { MessageSquareOff } from "lucide-react";
import { api, type UpdateStatus } from "@/lib/api";
import { addDays, startOfWeek } from "@/lib/dates";
import { useFilters, useList, useMe, usePeople, useProjects, useToday } from "@/lib/hooks";
import { PageHeader } from "@/components/bits";
import { More } from "@/components/more";
import { Button } from "@/components/ui/button";
import { FilterSelect } from "@/components/ui/field";
import { Empty, Failed, Loading } from "@/components/ui/states";
import { ByDay } from "./my-updates";
import { StatusChips } from "./status-chips";

/** What the whole team posted, newest first. */
export function Feed() {
  const me = useMe();
  const today = useToday();
  const [filters, setFilters] = useFilters("project", "person", "status", "when", "date");
  const projects = useProjects();
  const people = usePeople();
  const days = filters.date ? { date: filters.date }
    : filters.when === "today" ? { date: today }
      : filters.when === "yesterday" ? { date: addDays(today, -1) }
        : filters.when === "week" ? { from: startOfWeek(today), to: today } : {};
  const list = useList(["updates", "team", filters], (cursor) => api.updates.list({
    projectId: filters.project || undefined, personId: filters.person || undefined, status: (filters.status || undefined) as UpdateStatus | undefined, ...days, cursor,
  }));
  const filtered = Object.values(filters).some(Boolean);

  return (
    <>
      <PageHeader title="Daily updates" about={me.role === "ADMIN" ? "Everything people posted, newest first" : "Everything your team posted, newest first"} />
      <div className="mb-6 flex flex-col gap-3">
        <StatusChips value={filters.status} onChange={(status) => setFilters({ status })} />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <FilterSelect label="Project" value={filters.project} onChange={(event) => setFilters({ project: event.target.value })}>
            <option value="">All projects</option>
            {projects.data?.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
          </FilterSelect>
          <FilterSelect label="Person" value={filters.person} onChange={(event) => setFilters({ person: event.target.value })}>
            <option value="">Everyone</option>
            {people.data?.filter((person) => person.status === "ACTIVE").map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
          </FilterSelect>
          <FilterSelect label="When" value={filters.date ? "date" : filters.when} onChange={(event) => setFilters({ when: event.target.value, date: "" })}>
            <option value="">Any day</option>
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="week">This week</option>
            {filters.date && <option value="date">Chosen day</option>}
          </FilterSelect>
          <input type="date" aria-label="Choose a day" max={today} value={filters.date} onChange={(event) => setFilters({ date: event.target.value, when: "" })}
            className="min-h-11 w-full min-w-0 rounded-control bg-white px-3.5 text-[15px] font-medium ring-1 ring-line ring-inset" />
        </div>
      </div>
      <div className="max-w-4xl">
        {list.isPending ? <Loading /> : !list.items ? <Failed error={list.error} onRetry={list.refetch} />
          : list.items.length ? <ByDay updates={list.items} today={today} team />
            : (
              <Empty icon={MessageSquareOff} title="No updates here" action={filtered && <Button look="secondary" onClick={() => setFilters({ project: "", person: "", status: "", when: "", date: "" })}>Clear filters</Button>}>
                {filtered ? "Nothing matches these filters." : "Updates show up here as soon as people post them."}
              </Empty>
            )}
        <More list={list} />
      </div>
    </>
  );
}
