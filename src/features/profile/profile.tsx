"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ChevronRight, LogOut, Mail, MapPin, MapPinOff, Phone, Trash2, Undo2 } from "lucide-react";
import Link from "next/link";
import { api } from "@/lib/api";
import { WEEK } from "@/lib/dates";
import { ago, clockTime, firstName, phoneNumber, relativeDay, ROLE, timeOf } from "@/lib/format";
import { useAction, useMe, useOrganisation, useToday, useZone } from "@/lib/hooks";
import { loadPage } from "@/lib/session";
import { Avatar, PageHeader, Section, Tag } from "@/components/bits";
import { signOut } from "@/components/shell/app-shell";
import { Button, ButtonLink } from "@/components/ui/button";
import { Confirm, useOpen } from "@/components/ui/dialog";
import { Failed, FormError, Skeleton } from "@/components/ui/states";
import { SwitchRow } from "@/components/ui/switch";
import { CONSENT_VERSION } from "./consent-text";

export function Profile() {
  const me = useMe();
  const leave = useAction(signOut, { onDone: () => loadPage("/sign-in") });
  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
      <div className="flex flex-col gap-5">
        <section className="card p-5 sm:p-6">
          <PageHeader title={me.name} lead={<Avatar person={me} size="lg" />} about={<span className="flex flex-wrap items-center gap-2"><Tag>{ROLE[me.role]}</Tag>{me.managerName && `Reports to ${me.managerName}`}</span>} />
          <p className="flex min-h-12 items-center gap-3 border-t border-line"><Phone aria-hidden className="size-5 text-blue" />{phoneNumber(me.phone)}</p>
          <p className="flex min-h-12 items-center gap-3 border-t border-line"><Mail aria-hidden className="size-5 shrink-0 text-blue" /><span className="truncate">{me.workEmail ?? "No work e-mail"}</span></p>
          <p className="border-t border-line pt-3 text-sm text-muted">Something wrong here? {me.role === "ADMIN" ? <Link href={`/people/${me.id}`} className="font-semibold text-blue hover:underline">Change it</Link> : "Ask an admin to change it."}</p>
        </section>
        <WorkHours />
        <Button look="secondary" icon={LogOut} busy={leave.isPending} onClick={() => leave.mutate()} className="self-start">Sign out</Button>
      </div>
      <Location />
    </div>
  );
}

function Location() {
  const location = useQuery({ queryKey: ["location", "me"], queryFn: () => api.location.me() });
  const zone = useZone();
  const [stopping, setStopping] = useOpen();
  const [deleting, setDeleting] = useOpen();
  const turn = useAction((on: boolean) => api.location.setSharing(on), { done: (now) => (now.sharing ? "Sharing your location" : "Location is off") });
  const withdraw = useAction(() => api.location.consent("DECLINED", CONSENT_VERSION), { quiet: true, done: "You no longer share your location", onDone: () => setStopping(false) });
  const erase = useAction(() => api.location.deleteHistory(), { quiet: true, done: "Location history deleted", onDone: () => setDeleting(false) });
  if (location.isPending) return <Skeleton className="h-72" />;
  if (!location.data) return <Failed error={location.error} onRetry={location.refetch} />;
  const { consent, sharing, state, sharingUntil, lastSentAt, manager } = location.data;
  const who = manager ? firstName(manager.name) : "An admin";

  if (consent !== "ALLOWED") {
    return (
      <section className="card flex flex-col items-start gap-3 p-5 sm:p-6">
        <span className="flex size-12 items-center justify-center rounded-[15px] bg-page"><MapPinOff aria-hidden className="size-6" /></span>
        <h2 className="text-lg">Your location isn&apos;t shared</h2>
        <p className="text-muted">{consent === "DECLINED" ? "You said no to sharing your location." : "You haven't been asked yet."} You can read what it is used for, then decide.</p>
        <ButtonLink href="/location-consent" className="mt-1">Read and choose</ButtonLink>
      </section>
    );
  }
  const about = !sharing ? `${who} can't see where you are.`
    : state === "OUTSIDE_WORK_HOURS" ? `You're not working now, so ${who} can't see where you are.`
      : `${who} can see where you are${sharingUntil ? ` until ${timeOf(sharingUntil, zone)}` : ""}. ${lastSentAt ? `Last sent ${ago(lastSentAt)}.` : "Your phone hasn't sent a position yet."}`;
  return (
    <section className="card flex flex-col p-5 sm:p-6">
      <span className={`mb-2 flex size-12 items-center justify-center rounded-[15px] ${sharing ? "bg-green-tint text-green" : "bg-page"}`}>{sharing ? <MapPin aria-hidden className="size-6" /> : <MapPinOff aria-hidden className="size-6" />}</span>
      <SwitchRow label="Share my location during work" about={about} checked={sharing} disabled={turn.isPending} onChange={(on) => turn.mutate(on)} />
      <p className="mt-2 rounded-control bg-page px-4 py-3 text-[15px] text-muted">Your phone sends the position, not this website. This switch works for both.</p>
      <div className="mt-3 flex flex-col items-start">
        <Button look="quiet" size="sm" icon={Trash2} className="-ml-3.5" onClick={() => setDeleting(true)}>Delete my location history</Button>
        <Button look="quiet" size="sm" icon={Undo2} className="-ml-3.5 text-red hover:bg-coral-tint" onClick={() => setStopping(true)}>Take back my permission</Button>
      </div>
      <Confirm open={deleting} onOpenChange={setDeleting} title="Delete your location history?" action="Delete history" busy={erase.isPending} onConfirm={() => erase.mutate()} error={<FormError error={erase.error} />}>
        <p>Every position saved about you is deleted. This can&apos;t be undone.</p>
      </Confirm>
      <Confirm open={stopping} onOpenChange={setStopping} title="Take back your permission?" action="Take it back" busy={withdraw.isPending} onConfirm={() => withdraw.mutate()} error={<FormError error={withdraw.error} />}>
        <p>Sharing stops and your location history is deleted. You can allow it again at any time.</p>
      </Confirm>
    </section>
  );
}

function WorkHours() {
  const { workingDays, workStartsAt, workEndsAt, reminderAt } = useOrganisation();
  const today = useToday();
  const year = Number(today.slice(0, 4));
  const holidays = useQuery({
    queryKey: ["holidays", "next", year],
    queryFn: async () => [...(await api.calendar.holidays(year)).items, ...(await api.calendar.holidays(year + 1)).items],
  });
  const next = holidays.data?.find((holiday) => holiday.date >= today);
  const days = WEEK.filter((day) => workingDays.includes(day)).map((day) => day[0] + day.slice(1, 3).toLowerCase());
  return (
    <Section title="Work hours">
      <div className="card px-5 py-2">
        <p className="flex min-h-12 items-center justify-between gap-4"><span className="text-muted">{days.join(", ")}</span><span className="font-semibold">{clockTime(workStartsAt)} to {clockTime(workEndsAt)}</span></p>
        <p className="flex min-h-12 items-center justify-between gap-4 border-t border-line"><span className="text-muted">Daily reminder</span><span className="font-semibold">{clockTime(reminderAt)}</span></p>
        <Link href="/organisation/holidays" className="flex min-h-13 items-center gap-3 border-t border-line hover:text-blue">
          <CalendarDays aria-hidden className="size-5 text-blue" />
          <span className="flex-1">{next ? <>Next holiday: <span className="font-semibold">{next.name}</span>, {relativeDay(next.date, today)}</> : "Holidays"}</span>
          <ChevronRight aria-hidden className="size-5 text-edge" />
        </Link>
      </div>
    </Section>
  );
}
