"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarX2, ChevronLeft, ChevronRight, ListPlus, Mail, MapPinOff, Pencil, Phone, Send, UserX } from "lucide-react";
import Link from "next/link";
import { use, useState } from "react";
import { api, ApiError, type Person, type Role } from "@/lib/api";
import { addDays } from "@/lib/dates";
import { firstName, phoneNumber, relativeDay, ROLE, timeOf } from "@/lib/format";
import { useAction, useFilters, useMe, usePeople, useToday, useZone } from "@/lib/hooks";
import { canChangePeople, managesPeople } from "@/lib/permissions";
import { Avatar, PageHeader, Section, StatusBadge, Tag } from "@/components/bits";
import { Button, ButtonLink, IconButton } from "@/components/ui/button";
import { Confirm, Dialog, useOpen } from "@/components/ui/dialog";
import { ChoiceTiles, SelectField, TextField } from "@/components/ui/field";
import { Empty, Failed, FormError, Loading, Skeleton } from "@/components/ui/states";
import { locationText } from "../team/location-text";
import { hasMap, LazyMap } from "../team/lazy-map";
import { ABOUT_ROLE, isEmail } from "./add-person";

export function PersonPage({ params }: { params: Promise<{ personId: string }> }) {
  const { personId } = use(params);
  const person = useQuery({ queryKey: ["people", personId], queryFn: () => api.people.get(personId) });
  if (person.isPending) return <Loading />;
  if (!person.data) return <Failed error={person.error} onRetry={person.refetch} />;
  return <Details person={person.data} />;
}

function Details({ person }: { person: Person }) {
  const me = useMe();
  const [editing, setEditing] = useOpen();
  const [leaving, setLeaving] = useOpen();
  const invite = useAction(() => api.people.inviteAgain(person.id), { done: `Invite sent to ${firstName(person.name)} again` });
  const deactivate = useAction(() => api.people.deactivate(person.id), { quiet: true, done: `${person.name} can no longer sign in`, onDone: () => setLeaving(false) });
  const mayChange = canChangePeople(me) && person.status !== "DEACTIVATED";
  const active = person.status === "ACTIVE";

  return (
    <>
      <PageHeader title={person.name} lead={<Avatar person={person} size="lg" />}
        about={<span className="flex flex-wrap items-center gap-2">
          <Tag look={person.role === "ADMIN" ? "dark" : person.role === "MANAGER" ? "blue" : "plain"}>{ROLE[person.role]}</Tag>
          {person.status === "INVITED" && <Tag look="yellow">Invited, not signed in yet</Tag>}
          {person.status === "DEACTIVATED" && <Tag look="red">Deactivated</Tag>}
          {person.managerName && <span>Reports to {person.managerId === me.id ? "you" : person.managerName}</span>}
        </span>}
        actions={<>
          {active && <ButtonLink href={`/tasks/new?person=${person.id}`} icon={ListPlus}>Assign task</ButtonLink>}
          {person.status === "INVITED" && <Button icon={Send} busy={invite.isPending} onClick={() => invite.mutate()}>Send invite again</Button>}
          {mayChange && <Button look="secondary" icon={Pencil} onClick={() => setEditing(true)}>Edit</Button>}
        </>} />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <Day person={person} />
        <div className="flex flex-col gap-5">
          <div className="card flex flex-col px-5 py-2">
            <a href={`tel:${person.phone}`} className="flex min-h-13 items-center gap-3 font-medium hover:text-blue"><Phone aria-hidden className="size-5 text-blue" />{phoneNumber(person.phone)}</a>
            <span className="flex min-h-13 min-w-0 items-center gap-3 border-t border-line font-medium">
              <Mail aria-hidden className="size-5 shrink-0 text-blue" />
              {person.workEmail ? <a href={`mailto:${person.workEmail}`} className="min-w-0 truncate hover:text-blue">{person.workEmail}</a> : <span className="font-normal text-muted">No work e-mail</span>}
            </span>
          </div>
          {active && person.id !== me.id && <Location person={person} />}
          {mayChange && person.id !== me.id && <Button look="quiet" icon={UserX} className="self-start text-red hover:bg-coral-tint" onClick={() => setLeaving(true)}>Deactivate {firstName(person.name)}</Button>}
        </div>
      </div>

      <Dialog open={editing} onOpenChange={setEditing} title={`Edit ${person.name}`}><EditForm person={person} onDone={() => setEditing(false)} /></Dialog>
      <Confirm open={leaving} onOpenChange={setLeaving} title={`Deactivate ${person.name}?`} action="Deactivate" busy={deactivate.isPending} onConfirm={() => deactivate.mutate()} error={<FormError error={deactivate.error} />}>
        <p>They are signed out everywhere and can&apos;t sign in again. Their location stops being shared. What they posted stays.</p>
      </Confirm>
    </>
  );
}

function Day({ person }: { person: Person }) {
  const today = useToday();
  const zone = useZone();
  const [filters, setFilters] = useFilters("date");
  const date = filters.date || today;
  const day = useQuery({ queryKey: ["dashboard", person.id, date], queryFn: () => api.dashboard.personDay(person.id, date) });
  const go = (to: string) => setFilters({ date: to === today ? "" : to });
  return (
    <Section title={date === today ? "Today's tasks" : `Updates, ${relativeDay(date, today)}`} action={
      <span className="flex items-center gap-1">
        <IconButton icon={ChevronLeft} label="Day before" onClick={() => go(addDays(date, -1))} className="bg-white" />
        <input type="date" aria-label="Day" max={today} value={date} onChange={(event) => event.target.value && go(event.target.value)} className="min-h-11 rounded-control bg-white px-3 text-[15px] font-medium max-sm:w-36" />
        <IconButton icon={ChevronRight} label="Day after" disabled={date >= today} onClick={() => go(addDays(date, 1))} className="bg-white" />
      </span>
    }>
      {day.isPending ? <Loading /> : !day.data ? <Failed error={day.error} onRetry={day.refetch} /> : !day.data.tasks.length
        ? <Empty icon={CalendarX2} title={date === today ? "No open tasks" : "Nothing posted that day"} /> : <>
          {day.data.total !== null && <p className="-mt-2 text-muted">{day.data.updated} of {day.data.total} updated</p>}
          <ul className="card overflow-hidden">
            {day.data.tasks.map(({ task, project, status, update }) => (
              <li key={task.id} className="relative flex flex-col gap-2 border-b border-line px-5 py-4 last:border-0 hover:bg-page/60">
                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                  <span className="min-w-0 flex-1 basis-48">
                    <Link href={`/tasks/${task.id}`} className="font-semibold after:absolute after:inset-0">{task.name}</Link>
                    <span className="block text-[15px] text-muted">{project.name} · {update ? timeOf(update.writtenAt, zone) : "No update yet"}</span>
                  </span>
                  <StatusBadge status={status} />
                </div>
                {update?.note && <p className={`w-fit max-w-full rounded-[4px_16px_16px_16px] px-4 py-2.5 ${status === "BLOCKED" ? "bg-coral-tint" : "bg-page"}`}>{update.note}</p>}
              </li>
            ))}
          </ul>
          <Link href={`/updates?person=${person.id}`} className="font-semibold text-blue hover:underline">All updates from {firstName(person.name)}</Link>
        </>}
    </Section>
  );
}

function Location({ person }: { person: Person }) {
  const zone = useZone();
  const location = useQuery({ queryKey: ["location", person.id], queryFn: () => api.location.person(person.id), refetchInterval: 60_000 });
  if (location.isPending) return <Skeleton className="h-56" />;
  if (!location.data) return <Failed error={location.error} onRetry={location.refetch} />;
  const visible = location.data.state === "SHARING";
  return (
    <div className="card overflow-hidden">
      {visible && hasMap && <LazyMap people={[location.data]} className="h-44 rounded-none" />}
      <div className="flex items-center gap-3 px-5 py-4">
        {!visible && <MapPinOff aria-hidden className="size-5 shrink-0 text-muted" />}
        <p className="flex-1 text-[15px] font-medium">{locationText(location.data, zone)}</p>
        {visible && <Link href="/map" className="text-[15px] font-semibold text-blue hover:underline">Team map</Link>}
      </div>
    </div>
  );
}

function EditForm({ person, onDone }: { person: Person; onDone: () => void }) {
  const people = usePeople();
  const [version, setVersion] = useState(person.version);
  const [name, setName] = useState(person.name);
  const [role, setRole] = useState<Role>(person.role);
  const [managerId, setManagerId] = useState(person.managerId ?? "");
  const [workEmail, setWorkEmail] = useState(person.workEmail ?? "");
  const save = useAction(() => api.people.change(person.id, version, { name, role, managerId: managerId || undefined, workEmail }), { quiet: true, done: "Saved", onDone });
  const reload = useAction(() => api.people.get(person.id), {
    onDone: (latest) => { setVersion(latest.version); setName(latest.name); setRole(latest.role); setManagerId(latest.managerId ?? ""); setWorkEmail(latest.workEmail ?? ""); save.reset(); },
  });
  const badEmail = Boolean(workEmail.trim()) && !isEmail(workEmail.trim());
  const managers = people.data?.filter((one) => managesPeople(one.role) && one.id !== person.id) ?? [];
  return (
    <form noValidate className="flex flex-col gap-5" onSubmit={(event) => { event.preventDefault(); if (name.trim() && !badEmail && (managerId || role !== "EMPLOYEE")) save.mutate(); }}>
      <TextField label="Full name" value={name} maxLength={100} onChange={(event) => setName(event.target.value)} error={name.trim() ? undefined : "Enter their name"} />
      <ChoiceTiles label="Role" value={role} onChange={setRole} className="grid-cols-3" hint={ABOUT_ROLE[role]} choices={(["EMPLOYEE", "MANAGER", "ADMIN"] as Role[]).map((value) => ({ value, label: ROLE[value] }))} />
      <SelectField label="Reports to" value={managerId} onChange={(event) => setManagerId(event.target.value)} error={!managerId && role === "EMPLOYEE" ? "Choose who they report to" : undefined}>
        {!person.managerId && <option value="">Nobody</option>}
        {managers.map((one) => <option key={one.id} value={one.id}>{one.name}</option>)}
      </SelectField>
      <TextField label="Work e-mail" optional type="email" value={workEmail} onChange={(event) => setWorkEmail(event.target.value)}
        error={badEmail ? "Enter an e-mail address, or leave this empty" : save.error instanceof ApiError ? save.error.fields.workEmail : undefined} />
      <TextField label="Mobile number" value={phoneNumber(person.phone)} disabled hint="People sign in with this number, so it can't be changed here." />
      <FormError error={save.error} onReload={() => reload.mutate()} />
      <Button type="submit" busy={save.isPending || reload.isPending}>Save</Button>
    </form>
  );
}
