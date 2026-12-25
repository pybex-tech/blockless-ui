"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarCheck2, CircleAlert, CircleCheck, CircleMinus, Link2, MessagesSquare, PlugZap, Unplug, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { api, ApiError, type MicrosoftStatus, type MicrosoftUse } from "@/lib/api";
import { ago, count, dayAndTime } from "@/lib/format";
import { useAction, useZone } from "@/lib/hooks";
import { loadPage } from "@/lib/session";
import { Avatar, Section, Tag } from "@/components/bits";
import { Button, ButtonLink } from "@/components/ui/button";
import { Confirm, useOpen } from "@/components/ui/dialog";
import { Empty, Failed, FormError, Loading } from "@/components/ui/states";

const PROBLEM: Record<NonNullable<MicrosoftStatus["problem"]>, { title: string; fix: string }> = {
  ACCESS_REMOVED: { title: "Microsoft no longer lets us in", fix: "Someone removed our access in Microsoft 365. Disconnect here, then connect again." },
  NOT_ALLOWED: { title: "Microsoft refused to share the calendars", fix: "A permission is missing. Disconnect here, then connect again and accept every permission." },
  NOT_ANSWERING: { title: "Microsoft isn't answering", fix: "We keep trying. Leave already read stays in use." },
};

export function Microsoft() {
  const status = useQuery({ queryKey: ["microsoft"], queryFn: () => api.calendar.microsoft() });
  if (status.isPending) return <Loading rows={2} />;
  if (!status.data) return <Failed error={status.error} onRetry={status.refetch} />;
  return status.data.connected ? <Connected status={status.data} /> : <NotConnected available={status.data.available} />;
}

function NotConnected({ available }: { available: boolean }) {
  const connect = useAction(() => api.calendar.connectMicrosoft(), { quiet: true, onDone: ({ signInUrl }) => loadPage(signInUrl) });
  if (!available) return <Empty icon={PlugZap} title="Microsoft 365 isn't set up on this server">Whoever runs the server has to add the Microsoft app details first. The setup guide in the backend&apos;s README explains how.</Empty>;
  return (
    <section className="card max-w-3xl p-5 sm:p-7">
      <h2 className="text-xl">Connect Microsoft 365</h2>
      <ul className="mt-4 flex flex-col gap-4">
        <Reason icon={CalendarCheck2} title="Leave from Outlook and Shifts">People who are off aren&apos;t reminded, and don&apos;t count as missing an update.</Reason>
        <Reason icon={MessagesSquare} title="Notifications in Teams">People get the same messages in Teams as on their phone. Everyone can turn this off.</Reason>
      </ul>
      <p className="mt-5 rounded-control bg-page px-4 py-3 text-[15px] text-muted">Microsoft asks for a Global Administrator or Privileged Role Administrator of your company. We only read when people are away, not what their meetings are about.</p>
      <div className="mt-5 flex flex-col items-start gap-4">
        <FormError error={connect.error} />
        <Button icon={Link2} busy={connect.isPending} onClick={() => connect.mutate()}>Connect Microsoft 365</Button>
      </div>
    </section>
  );
}

function Reason({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: string }) {
  return <li className="flex gap-3.5"><span className="flex size-11 shrink-0 items-center justify-center rounded-[13px] bg-blue-tint text-blue"><Icon aria-hidden className="size-5" /></span><span><span className="block font-semibold">{title}</span><span className="block text-muted">{children}</span></span></li>;
}

function Connected({ status }: { status: MicrosoftStatus }) {
  const zone = useZone();
  const [leaving, setLeaving] = useOpen();
  const disconnect = useAction(() => api.calendar.disconnectMicrosoft(), { quiet: true, done: "Microsoft 365 is disconnected", onDone: () => setLeaving(false) });
  const problem = status.problem && PROBLEM[status.problem];
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      {problem && <div role="alert" className="flex gap-3 rounded-card bg-coral-tint p-5"><CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-red" /><p><span className="block font-semibold">{problem.title}</span>{problem.fix}</p></div>}
      <section className="card p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-3"><h2 className="flex-1 text-xl">Microsoft 365</h2>{problem ? <Tag look="red">Needs attention</Tag> : <Tag look="green">Connected</Tag>}</div>
        <p className="mt-1 text-muted">Connected by {status.connectedBy?.name ?? "someone who has left"}{status.connectedAt && `, ${dayAndTime(status.connectedAt, zone)}`}. {status.lastSyncAt ? `Last read ${ago(status.lastSyncAt)}.` : "Nothing read yet."}</p>
        <ul className="mt-4 divide-y divide-line">
          <Use label="Leave from Outlook" use={status.outlook} /><Use label="Time off from Shifts" use={status.shifts} /><Use label="Messages in Teams" use={status.teamsAlerts ? "WORKING" : "NOT_USED"} />
        </ul>
        <Button look="quiet" icon={Unplug} className="mt-3 -ml-5 text-red hover:bg-coral-tint" onClick={() => setLeaving(true)}>Disconnect</Button>
      </section>
      <Section title="People">
        <div className="card px-5 py-2">
          <p className="flex min-h-13 items-center justify-between gap-4"><span>Found in Microsoft 365</span><span className="font-semibold">{status.peopleFound}</span></p>
          <p className="flex min-h-13 items-center justify-between gap-4 border-t border-line"><span>Without a work e-mail here</span><span className="font-semibold">{status.peopleWithoutWorkEmail}</span></p>
        </div>
        {status.peopleNotFound.length > 0 && (
          <div className="card px-5 py-3">
            <p className="py-1.5 font-semibold">{count(status.peopleNotFound.length, "work e-mail")} not found in Microsoft 365</p>
            <ul>{status.peopleNotFound.map((person) => (
              <li key={person.id} className="flex min-h-14 items-center gap-3 border-t border-line"><Avatar person={person} size="sm" /><span className="flex-1">{person.name}</span><Link href={`/people/${person.id}`} className="font-semibold text-blue hover:underline">Check e-mail</Link></li>
            ))}</ul>
          </div>
        )}
      </Section>
      <Confirm open={leaving} onOpenChange={setLeaving} title="Disconnect Microsoft 365?" action="Disconnect" busy={disconnect.isPending} onConfirm={() => disconnect.mutate()} error={<FormError error={disconnect.error} />}>
        <p>All leave read from Microsoft is forgotten, so people on leave get reminders again. Messages in Teams stop.</p>
      </Confirm>
    </div>
  );
}

function Use({ label, use }: { label: string; use: MicrosoftUse | null }) {
  const [Icon, text, look] = use === "WORKING" ? [CircleCheck, "Working", "text-green"] as const : use === "NOT_ALLOWED" ? [CircleAlert, "Not allowed by Microsoft", "text-red"] as const
    : [CircleMinus, use === null ? "Checking" : "Not used", "text-muted"] as const;
  return <li className="flex min-h-13 items-center gap-3"><span className="flex-1">{label}</span><span className={`inline-flex items-center gap-1.5 font-semibold ${look}`}><Icon aria-hidden className="size-4.5" />{text}</span></li>;
}

const BACK: Record<string, string> = {
  MICROSOFT_DECLINED: "Nobody accepted the permissions, so nothing was connected.",
  MICROSOFT_LINK_EXPIRED: "This took too long or was already used.",
  MICROSOFT_ADMIN_NEEDED: "That account isn't an administrator. Sign in to Microsoft as a Global Administrator or Privileged Role Administrator.",
};

/** Where Microsoft sends the browser back to, with a one-time code or an error. */
export function MicrosoftReturn() {
  const params = useSearchParams();
  const router = useRouter();
  const [state, code, declined] = [params.get("state"), params.get("code"), params.get("error")];
  const finish = useAction(() => api.calendar.finishMicrosoft(state ?? "", code ?? ""), { quiet: true, done: "Microsoft 365 is connected", onDone: () => router.replace("/organisation/microsoft-365") });
  const started = useRef(false);
  const { mutate } = finish;
  useEffect(() => {
    if (code && state && !started.current) { // the code works once
      started.current = true;
      mutate();
    }
  }, [code, state, mutate]);

  const problem = finish.error instanceof ApiError ? BACK[finish.error.code] ?? `${finish.error.message}.` : finish.error ? "Something went wrong." : declined ? BACK[declined] ?? "Signing in to Microsoft didn't work." : !code || !state ? BACK.MICROSOFT_LINK_EXPIRED : null;
  if (problem) return <Empty icon={CircleAlert} title="Microsoft 365 isn't connected" action={<ButtonLink href="/organisation/microsoft-365">Start again</ButtonLink>}>{problem}</Empty>;
  return <Empty icon={Link2} title="Connecting Microsoft 365">This takes a few seconds. Keep this page open.</Empty>;
}
