"use client";

import { useQuery } from "@tanstack/react-query";
import { BellRing, Check, PartyPopper, Reply, UsersRound } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";
import { api, type Blocked, type TeamToday as Today } from "@/lib/api";
import { cn } from "@/lib/cn";
import { dayIn } from "@/lib/dates";
import { count, dayAndTime, firstName, longDay, relativeDayInText } from "@/lib/format";
import { useAction, useFilters, useMe, useProjects, useToday, useZone } from "@/lib/hooks";
import { Avatar, PageHeader, Section, Tag } from "@/components/bits";
import { Button, ButtonLink } from "@/components/ui/button";
import { FilterSelect } from "@/components/ui/field";
import { Empty, Failed, Loading } from "@/components/ui/states";

export function TeamToday() {
  const me = useMe();
  const today = useToday();
  const [filters, setFilters] = useFilters("project");
  const projects = useProjects();
  const team = useQuery({ queryKey: ["dashboard", "team", filters.project], queryFn: () => api.dashboard.teamToday(filters.project || undefined), refetchInterval: 60_000 });
  const data = team.data;
  return (
    <>
      <PageHeader title={me.role === "ADMIN" ? "Everyone today" : "Team today"} about={longDay(today)} actions={
        <FilterSelect label="Project" value={filters.project} onChange={(event) => setFilters({ project: event.target.value })} className="w-56">
          <option value="">All projects</option>
          {projects.data?.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
        </FilterSelect>
      } />
      {team.isPending ? <Loading /> : !data ? <Failed error={team.error} onRetry={team.refetch} />
        : !data.teamSize ? <Empty icon={UsersRound} title="Nobody here yet" action={<ButtonLink href="/people/new">Add person</ButtonLink>}>{filters.project ? "There is nobody from your team on this project." : "Add people to your team to see their day."}</Empty>
          : <Board data={data} project={filters.project} />}
    </>
  );
}

function Board({ data, project }: { data: Today; project: string }) {
  const query = project ? `&project=${project}` : "";
  const quiet = [
    data.peopleWithoutTasks > 0 && `${count(data.peopleWithoutTasks, "person has", "people have")} no open tasks`,
    data.peopleOff > 0 && `${count(data.peopleOff, "person is", "people are")} off today${data.onLeave.length ? ` (${data.onLeave.map((person) => person.name).join(", ")} on leave)` : ""}`,
  ].filter(Boolean);
  return (
    <>
      <div className="mb-3 grid grid-cols-3 gap-2.5 sm:gap-4">
        <Stat number={data.blockedTasks} label="blocked" look="bg-coral text-ink" href={`/updates?status=BLOCKED${query}`} />
        <Stat number={data.peopleNotPosted} label="not posted" look="bg-yellow text-ink" href="#not-posted" />
        <Stat number={data.peoplePosted} label="posted" look="bg-blue text-white" href={`/updates?when=today${query}`} />
      </div>
      <p className="mb-7 text-muted">{data.peoplePosted} of {count(data.teamSize, "person", "people")} {data.peoplePosted === 1 ? "has" : "have"} posted today.{quiet.length > 0 && ` ${quiet.join(". ")}.`}</p>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <Section title="Blocked" count={data.blocked.length}>
          {data.blocked.length ? <ul className="flex flex-col gap-3">{data.blocked.map((blocked) => <BlockedCard key={blocked.task.id} blocked={blocked} />)}</ul>
            : <Empty icon={PartyPopper} title="Nothing is blocked" className="py-9" />}
        </Section>
        <NotPosted key={project} people={data.notPosted} today={data.date} />
      </div>
    </>
  );
}

function Stat({ number, label, look, href }: { number: number; label: string; look: string; href: string }) {
  return (
    <Link href={href as Route} className={cn("flex flex-col rounded-card px-4 py-3.5 transition-transform hover:-translate-y-0.5 sm:px-6 sm:py-5", look)}>
      <span className="text-[38px] leading-none font-bold tracking-tight sm:text-5xl">{number}</span>
      <span className="mt-1.5 text-[15px] font-semibold sm:text-base">{label}</span>
    </Link>
  );
}

function BlockedCard({ blocked }: { blocked: Blocked }) {
  const zone = useZone();
  const today = useToday();
  const { person, postedBy } = blocked;
  const old = blocked.writtenAt !== null && dayIn(zone, blocked.writtenAt) < today;
  return (
    <li className="card flex gap-3.5 p-5">
      <Avatar person={person} />
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <div>
          <p className="flex flex-wrap items-baseline justify-between gap-x-3">
            <Link href={`/people/${person.id}`} className="font-semibold hover:underline">{person.name}</Link>
            {blocked.writtenAt && <time dateTime={blocked.writtenAt} className={cn("text-sm", old ? "font-semibold text-red" : "text-muted")}>{dayAndTime(blocked.writtenAt, zone)}</time>}
          </p>
          <p className="text-[15px] text-muted">{blocked.task.name} · {blocked.project.name}</p>
        </div>
        {blocked.note && <p className="w-fit max-w-full rounded-[4px_16px_16px_16px] bg-coral-tint px-4 py-2.5">{blocked.note}</p>}
        {postedBy && postedBy.id !== person.id && <p className="text-sm text-muted">Reported by {postedBy.name}, who had this task before.</p>}
        <ButtonLink href={`/tasks/${blocked.task.id}`} look="secondary" size="sm" icon={Reply} className="self-start">Reply to {firstName(person.name)}</ButtonLink>
      </div>
    </li>
  );
}

function NotPosted({ people, today }: { people: Today["notPosted"]; today: string }) {
  const [reminded, setReminded] = useState<string[]>([]);
  const remind = useAction((ids: string[]) => api.notifications.remind(ids), {
    done: ({ sent, skipped }) => sent ? `${count(sent, "reminder")} sent${skipped ? `. ${count(skipped, "person was", "people were")} reminded less than an hour ago.` : ""}` : "Already reminded in the last hour",
    onDone: (_, ids) => setReminded((all) => [...all, ...ids]),
  });
  const left = people.filter((person) => !reminded.includes(person.id));
  return (
    <div id="not-posted" className="scroll-mt-24">
      <Section title="Not posted yet" count={people.length} action={left.length > 1 && (
        <Button look="quiet" size="sm" icon={BellRing} busy={remind.isPending && remind.variables.length > 1} onClick={() => remind.mutate(left.map((person) => person.id))}>{left.length === 2 ? "Remind both" : `Remind all ${left.length}`}</Button>
      )}>
        {people.length ? (
          <ul className="card px-4">
            {people.map((person) => (
              <li key={person.id} className="flex min-h-17 items-center gap-3 border-b border-line last:border-0">
                <Avatar person={person} />
                <span className="min-w-0 flex-1">
                  <Link href={`/people/${person.id}`} className="block truncate font-semibold hover:underline">{person.name}</Link>
                  <span className="block text-sm text-muted">{person.lastUpdateDate ? `Last posted ${relativeDayInText(person.lastUpdateDate, today)}` : "Has never posted"}</span>
                </span>
                {reminded.includes(person.id) ? <Tag look="green"><Check aria-hidden className="mr-1 size-4" />Reminded</Tag>
                  : <Button look="secondary" size="sm" busy={remind.isPending && remind.variables.length === 1 && remind.variables[0] === person.id} onClick={() => remind.mutate([person.id])} aria-label={`Remind ${person.name}`}>Remind</Button>}
              </li>
            ))}
          </ul>
        ) : <Empty icon={Check} title="Everyone has posted" className="py-9" />}
      </Section>
    </div>
  );
}
