"use client";

import { useQuery } from "@tanstack/react-query";
import { ClipboardList, ListPlus, MapPin, MapPinOff, SearchX, SquarePen } from "lucide-react";
import Link from "next/link";
import { api, type Task, type TaskStatus } from "@/lib/api";
import { cn } from "@/lib/cn";
import { addDays } from "@/lib/dates";
import { count, firstName, longDay } from "@/lib/format";
import { useFilters, useList, useMe, useProjects, useToday } from "@/lib/hooks";
import { PageHeader, Section } from "@/components/bits";
import { More } from "@/components/more";
import { ButtonLink } from "@/components/ui/button";
import { Chips, FilterSelect } from "@/components/ui/field";
import { Empty, Failed, Loading } from "@/components/ui/states";
import { isOpen, TaskRow } from "./task-row";

type StatusFilter = "" | TaskStatus;

export function MyTasks() {
  const me = useMe();
  const today = useToday();
  const [filters, setFilters] = useFilters("status", "project", "due");
  const projects = useProjects();
  const dueBefore = filters.due === "late" ? today : filters.due === "week" ? addDays(today, 7) : undefined;
  const load = (cursor?: string) => api.tasks.list({
    assigneeId: "me", projectId: filters.project || undefined, status: (filters.status || undefined) as TaskStatus | undefined, dueBefore, cursor, limit: 50,
  });
  const list = useList(["tasks", "mine", filters], load);
  const summary = useQuery({ queryKey: ["tasks", "mine", "summary"], queryFn: () => api.tasks.list({ assigneeId: "me", limit: 1 }) }).data?.summary;
  const filtered = Boolean(filters.status || filters.project || filters.due);

  return (
    <>
      <PageHeader title={`Hi ${firstName(me.name)}`} about={longDay(today)} actions={<>
        <SharingPill />
        <ButtonLink href="/tasks/new" look="secondary" icon={ListPlus} className="max-sm:flex-1">New task</ButtonLink>
        <ButtonLink href="/updates/new" icon={SquarePen} className="max-sm:-order-1 max-sm:w-full">Add today&apos;s update</ButtonLink>
      </>} />
      {summary && summary.total > 0 && <Progress total={summary.total} left={summary.needUpdateToday} />}

      <div className="mb-5 flex flex-wrap items-center gap-2 max-sm:flex-col max-sm:flex-nowrap max-sm:items-stretch">
        <Chips<StatusFilter> label="Status" value={filters.status as StatusFilter} onChange={(status) => setFilters({ status })}
          choices={[{ value: "", label: "All open" }, { value: "BLOCKED", label: "Blocked" }, { value: "ON_TRACK", label: "On track" }, { value: "PENDING", label: "Pending" }, { value: "COMPLETED", label: "Completed" }, { value: "CANCELLED", label: "Cancelled" }]} />
        <div className="flex gap-2 max-sm:w-full lg:ml-auto">
          <FilterSelect label="Project" value={filters.project} onChange={(event) => setFilters({ project: event.target.value })} className="flex-1 sm:w-48">
            <option value="">All projects</option>
            {projects.data?.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
          </FilterSelect>
          <FilterSelect label="Due" value={filters.due} onChange={(event) => setFilters({ due: event.target.value })} className="flex-1 sm:w-40">
            <option value="">Any due date</option>
            <option value="late">Overdue</option>
            <option value="week">Next 7 days</option>
          </FilterSelect>
        </div>
      </div>

      {list.isPending ? <Loading /> : list.isError && !list.items ? <Failed error={list.error} onRetry={list.refetch} />
        : !list.items?.length ? (filtered
          ? <Empty icon={SearchX} title="No tasks match">Try another status, project or due date.</Empty>
          : <Empty icon={ClipboardList} title="You have no open tasks" action={<ButtonLink href="/tasks/new" look="secondary">New task</ButtonLink>}>Tasks given to you show up here.</Empty>)
          : filters.status ? <TaskList tasks={list.items} /> : <Groups tasks={list.items} />}
      <More list={list} />
    </>
  );
}

function Groups({ tasks }: { tasks: Task[] }) {
  const groups = [
    { title: "Needs an update today", tasks: tasks.filter((task) => isOpen(task) && !task.updatedToday) },
    { title: "Updated today", tasks: tasks.filter((task) => isOpen(task) && task.updatedToday) },
    { title: "Completed today", tasks: tasks.filter((task) => !isOpen(task)) },
  ].filter((group) => group.tasks.length);
  return <div className="flex flex-col gap-6">{groups.map((group) => <Section key={group.title} title={group.title} count={group.tasks.length}><TaskList tasks={group.tasks} /></Section>)}</div>;
}

function TaskList({ tasks }: { tasks: Task[] }) {
  return (
    <ul className="card overflow-hidden">
      {tasks.map((task) => (
        <TaskRow key={task.id} task={task} action={isOpen(task) && !task.updatedToday
          ? <ButtonLink href={`/updates/new?task=${task.id}`} look="secondary" size="sm" aria-label={`Add update for ${task.name}`}>Add update</ButtonLink> : undefined} />
      ))}
    </ul>
  );
}

function Progress({ total, left }: { total: number; left: number }) {
  return (
    <div className="card mb-6 p-5">
      <p className="text-lg font-bold tracking-tight">
        {left === 0 ? "Every task has an update today" : `${left} of ${count(total, "task")} still ${left === 1 ? "needs" : "need"} an update`}
      </p>
      <div aria-hidden className="mt-3 flex gap-1.5">
        {Array.from({ length: Math.min(total, 24) }, (_, index) => <span key={index} className={cn("h-2.5 flex-1 rounded-full", index < Math.min(total, 24) - left ? "bg-blue" : "bg-line")} />)}
      </div>
    </div>
  );
}

/** Reminds people that their location is visible, on the page they open most. */
function SharingPill() {
  const location = useQuery({ queryKey: ["location", "me"], queryFn: () => api.location.me() });
  if (!location.data?.manager) return null;
  const on = location.data.state === "SHARING" || location.data.state === "NO_POSITION";
  const Icon = on ? MapPin : MapPinOff;
  return (
    <Link href="/profile" className={cn("inline-flex min-h-12 items-center gap-2 rounded-control px-4 text-[15px] font-semibold", on ? "bg-green-tint text-green" : "bg-white text-muted ring-1 ring-line ring-inset")}>
      <Icon aria-hidden className="size-4.5" />{on ? "Sharing location" : "Location off"}
    </Link>
  );
}
