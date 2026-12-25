"use client";

import Link from "next/link";
import type { Update } from "@/lib/api";
import { timeOf } from "@/lib/format";
import { useZone } from "@/lib/hooks";
import { cn } from "@/lib/cn";
import { Avatar, StatusBadge } from "./bits";
import { Files } from "./files";

/** One posted update, under a heading with its day. The note sits in a speech bubble, as in the mobile design. */
export function UpdateCard({ update, showPerson = true, linkPerson }: { update: Update; showPerson?: boolean; linkPerson?: boolean }) {
  const zone = useZone();
  return (
    <article className="card flex gap-3 p-4 sm:p-5">
      {showPerson && <Avatar person={update.person} />}
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <div className="min-w-0 flex-1 basis-44">
            {showPerson && (
              <p className="font-semibold">
                {linkPerson ? <Link href={`/people/${update.person.id}`} className="hover:underline">{update.person.name}</Link> : update.person.name}
              </p>
            )}
            <Link href={`/tasks/${update.task.id}`} className={cn("hover:underline", showPerson ? "text-[15px] text-muted" : "font-semibold")}>{update.task.name}</Link>
          </div>
          <StatusBadge status={update.status} />
        </div>
        {update.note && (
          <p className={cn("w-fit max-w-full rounded-[4px_16px_16px_16px] px-4 py-2.5 wrap-anywhere whitespace-pre-line", update.status === "BLOCKED" ? "bg-coral-tint" : "bg-page")}>{update.note}</p>
        )}
        <Files ids={update.fileIds} />
        <p className="text-sm text-muted">{update.project.name} · <time dateTime={update.writtenAt}>{timeOf(update.writtenAt, zone)}</time></p>
      </div>
    </article>
  );
}
