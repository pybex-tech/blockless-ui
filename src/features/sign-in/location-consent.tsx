"use client";

import { useQueries } from "@tanstack/react-query";
import { Clock, Eye, ShieldCheck, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { api, type ConsentChoice } from "@/lib/api";
import { clockTime } from "@/lib/format";
import { meQuery, organisationQuery, useAction } from "@/lib/hooks";
import { homeOf } from "@/components/shell/nav";
import { Button } from "@/components/ui/button";
import { Failed, FormError, Loading } from "@/components/ui/states";
import { CONSENT_VERSION } from "../profile/consent-text";

export function LocationConsent() {
  const router = useRouter();
  const [me, organisation] = useQueries({ queries: [meQuery, organisationQuery] });
  const choose = useAction((choice: ConsentChoice) => api.location.consent(choice, CONSENT_VERSION), {
    quiet: true, done: (now) => (now.sharing ? "Location sharing is on" : null), onDone: () => router.replace(homeOf(me.data!.role)),
  });
  const error = me.error ?? organisation.error;
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center sm:py-10">
      <div className="overflow-hidden bg-white max-sm:min-h-dvh sm:rounded-[24px]">
        <Picture />
        <div className="flex flex-col gap-5 px-6 py-7 sm:px-9">
          {error ? <Failed error={error} /> : !me.data || !organisation.data ? <Loading rows={2} /> : <>
            <h1 className="text-[28px] leading-tight">Share your location during work hours</h1>
            <ul className="flex flex-col gap-4">
              <Reason icon={Clock} title={`Only ${clockTime(organisation.data.workStartsAt)} to ${clockTime(organisation.data.workEndsAt)}`}>Sharing stops by itself after work and on days off.</Reason>
              <Reason icon={ShieldCheck} title="Only your manager and admin">Teammates never see where you are.</Reason>
              <Reason icon={Eye} title="Always visible to you">Your Tasks and Profile pages show when sharing is on. You can turn it off at any time.</Reason>
            </ul>
            <FormError error={choose.error} />
            <div className="flex flex-col gap-2">
              <Button busy={choose.isPending && choose.variables === "ALLOWED"} disabled={choose.isPending} onClick={() => choose.mutate("ALLOWED")}>Allow location</Button>
              <Button look="quiet" busy={choose.isPending && choose.variables === "DECLINED"} disabled={choose.isPending} onClick={() => choose.mutate("DECLINED")}>Not now</Button>
            </div>
          </>}
        </div>
      </div>
    </main>
  );
}

function Reason({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return <li className="flex gap-3.5"><span className="flex size-11 shrink-0 items-center justify-center rounded-[13px] bg-blue-tint text-blue"><Icon aria-hidden className="size-5" /></span><span><span className="block font-semibold">{title}</span><span className="block text-muted">{children}</span></span></li>;
}

function Picture() {
  return (
    <svg aria-hidden viewBox="0 30 390 220" preserveAspectRatio="xMidYMid slice" className="h-52 w-full bg-[#ffd9cc]">
      <path d="M0 206C70 176 120 226 200 196S330 150 390 176V270H0z" fill="#FFB79F" /><path d="M0 240C90 216 170 256 250 230S350 206 390 216V270H0z" fill="#FF9571" />
      <ellipse cx="195" cy="226" rx="44" ry="9" fill="#C9431C" />
      <path d="M195 224s-62-56-62-104a62 62 0 0 1 124 0c0 48-62 104-62 104z" fill="#1D3FD8" /><path d="M195 224s62-56 62-104a62 62 0 0 0-62-62z" fill="#16309F" />
      <circle cx="195" cy="120" r="34" fill="#FFFFFF" /><path d="M195 100v21l13 8" fill="none" stroke="#1B1D2A" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
