"use client";

import { useQuery } from "@tanstack/react-query";
import { Laptop, Smartphone } from "lucide-react";
import { useState } from "react";
import { api, type Session } from "@/lib/api";
import { ago, dayAndTime } from "@/lib/format";
import { useAction, useZone } from "@/lib/hooks";
import { PageHeader, Tag } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/dialog";
import { Failed, FormError, Loading } from "@/components/ui/states";

export function Devices() {
  const zone = useZone();
  const sessions = useQuery({ queryKey: ["sessions"], queryFn: () => api.auth.sessions() });
  const [ending, setEnding] = useState<Session | null>(null);
  const end = useAction((session: Session) => api.auth.endSession(session.id), { quiet: true, done: "Signed out on that device", onDone: () => setEnding(null) });
  if (sessions.isPending) return <Loading rows={2} />;
  if (!sessions.data) return <Failed error={sessions.error} onRetry={sessions.refetch} />;
  return (
    <div className="max-w-3xl">
      <PageHeader title="Signed-in devices" about="If you lost a phone or don't know a device, sign it out." />
      <ul className="card px-5">
        {sessions.data.items.map((session) => {
          const Icon = / on /.test(session.deviceName ?? "") ? Laptop : Smartphone;
          return (
            <li key={session.id} className="flex min-h-19 items-center gap-4 border-b border-line py-3 last:border-0">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-[13px] bg-page"><Icon aria-hidden className="size-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{session.deviceName ?? "Unknown device"}</span>
                <span className="block text-sm text-muted">{session.current ? "In use now" : `Last used ${ago(session.lastUsedAt)}`} · Signed in {dayAndTime(session.createdAt, zone)}</span>
              </span>
              {session.current ? <Tag look="green">This device</Tag> : <Button look="secondary" size="sm" onClick={() => { end.reset(); setEnding(session); }} aria-label={`Sign out ${session.deviceName ?? "unknown device"}`}>Sign out</Button>}
            </li>
          );
        })}
      </ul>
      <Confirm open={ending !== null} onOpenChange={(open) => !open && setEnding(null)} title={`Sign out ${ending?.deviceName ?? "this device"}?`} action="Sign it out" busy={end.isPending} onConfirm={() => ending && end.mutate(ending)} error={<FormError error={end.error} />}>
        <p>Whoever has it needs a new code to sign in again.</p>
      </Confirm>
    </div>
  );
}
