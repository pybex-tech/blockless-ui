"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarSearch, SquarePen } from "lucide-react";
import { useState } from "react";
import { api, type Update, type UpdateStatus } from "@/lib/api";
import { addDays } from "@/lib/dates";
import { relativeDay } from "@/lib/format";
import { useFilters, useList, useToday } from "@/lib/hooks";
import { PageHeader, Section } from "@/components/bits";
import { More } from "@/components/more";
import { UpdateCard } from "@/components/update-card";
import { Button, ButtonLink } from "@/components/ui/button";
import { Empty, Failed, Loading } from "@/components/ui/states";
import { DayPicker } from "./day-picker";
import { StatusChips } from "./status-chips";

export function MyUpdates() {
  const today = useToday();
  const [filters, setFilters] = useFilters("date", "status");
  const [month, setMonth] = useState(filters.date || today);
  const list = useList(["updates", "mine", filters], (cursor) =>
    api.updates.list({ personId: "me", date: filters.date || undefined, status: (filters.status || undefined) as UpdateStatus | undefined, cursor }));
  const from = `${month.slice(0, 7)}-01`;
  const inMonth = useQuery({
    queryKey: ["updates", "mine", "month", from],
    queryFn: () => api.updates.list({ personId: "me", from, to: addDays(from, 30), limit: 100 }),
  });
  const marked = new Set(inMonth.data?.items.map((update) => update.workDate));

  return (
    <>
      <PageHeader title="My updates" actions={<ButtonLink href="/updates/new" icon={SquarePen}>Add today&apos;s update</ButtonLink>} />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <DayPicker month={month} onMonth={setMonth} chosen={filters.date || null} onChoose={(day) => setFilters({ date: day ?? "" })} today={today} marked={marked} />
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusChips value={filters.status} onChange={(status) => setFilters({ status })} />
            {filters.date && <Button look="quiet" size="sm" onClick={() => setFilters({ date: "" })}>Show all days</Button>}
          </div>
          {list.isPending ? <Loading /> : !list.items ? <Failed error={list.error} onRetry={list.refetch} />
            : list.items.length ? <ByDay updates={list.items} today={today} />
              : <Empty icon={CalendarSearch} title="No updates here">{filters.date || filters.status ? "Choose another day or status." : "What you post shows up here, day by day."}</Empty>}
          <More list={list} />
        </div>
      </div>
    </>
  );
}

export function ByDay({ updates, today, team }: { updates: Update[]; today: string; team?: boolean }) {
  const days = Object.entries(Object.groupBy(updates, (update) => update.workDate));
  return (
    <div className="flex flex-col gap-6">
      {days.map(([day, own]) => (
        <Section key={day} title={relativeDay(day, today)}>
          <div className="flex flex-col gap-3">{own!.map((update) => <UpdateCard key={update.id} update={update} showPerson={team ?? false} linkPerson={team} />)}</div>
        </Section>
      ))}
    </div>
  );
}
