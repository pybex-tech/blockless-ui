"use client";

import { useQueryClient } from "@tanstack/react-query";
import { FlaskConical, RotateCcw } from "lucide-react";
import { useState } from "react";
import { db, reset, save, type Db } from "@/lib/mock/db";
import { cn } from "@/lib/cn";
import { getSignedInId, loadPage } from "@/lib/session";
import { Avatar } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Dialog, useOpen } from "@/components/ui/dialog";
import { ChoiceTiles } from "@/components/ui/field";
import { SwitchRow } from "@/components/ui/switch";
import { DEMO_PEOPLE, viewAs } from "./demo-people";

type Microsoft = "ready" | "missing" | "ACCESS_REMOVED" | "NOT_ALLOWED" | "NOT_ANSWERING";

/** Controls for reviewing the mock: switch person, and see how screens behave when things go wrong. */
export function DemoPanel() {
  const [open, setOpen] = useOpen();
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="fixed z-30 inline-flex min-h-11 items-center gap-2 rounded-control bg-ink px-4 text-[15px] font-semibold text-white max-lg:top-2.5 max-lg:right-19 lg:right-6 lg:bottom-6 lg:shadow-float">
        <FlaskConical aria-hidden className="size-4.5 text-yellow" />Demo
      </button>
      <Dialog open={open} onOpenChange={setOpen} title="Demo controls" about="Everything here is made up and stays in this browser. The time is fixed to a working afternoon."><Controls /></Dialog>
    </>
  );
}

function Controls() {
  const client = useQueryClient();
  const [preview, setPreview] = useState(() => ({ ...db().preview }));
  const [microsoft, setMicrosoft] = useState<Microsoft>(() => (db().microsoft.available ? db().microsoft.problem ?? "ready" : "missing"));
  const signedIn = getSignedInId();

  function change(next: Partial<Db["preview"]>) {
    Object.assign(db().preview, next);
    save();
    setPreview({ ...db().preview });
    void client.resetQueries({ predicate: (query) => query.queryKey[0] !== "me" && query.queryKey[0] !== "organisation" });
  }
  function changeMicrosoft(state: Microsoft) {
    const row = db().microsoft;
    row.available = state !== "missing";
    row.problem = state === "ready" || state === "missing" ? null : state;
    if (state === "missing") Object.assign(row, { connectedById: null, connectedAt: null });
    else if (row.problem && !row.connectedById) Object.assign(row, { connectedById: "sameer", connectedAt: new Date(Date.now() + db().clockOffset).toISOString() });
    save();
    setMicrosoft(state);
    void client.invalidateQueries();
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h3 className="mb-2 text-[15px]">View as</h3>
        <div className="grid gap-2 sm:grid-cols-3">
          {DEMO_PEOPLE.map((person) => (
            <button key={person.id} type="button" aria-pressed={person.id === signedIn} onClick={() => viewAs(person.id)}
              className={cn("flex items-center gap-2.5 rounded-control border-2 border-line p-2.5 text-left hover:bg-page", person.id === signedIn && "border-blue bg-blue-tint")}>
              <Avatar person={person} size="sm" /><span className="min-w-0"><span className="block text-[15px] font-semibold">{person.role}</span><span className="block truncate text-sm text-muted">{person.name.split(" ")[0]}</span></span>
            </button>
          ))}
        </div>
      </div>
      <div>
        <h3 className="text-[15px]">When things go wrong</h3>
        <div className="divide-y divide-line">
          <SwitchRow label="Slow connection" about="Everything takes 2.5 seconds" checked={preview.slow} onChange={(slow) => change({ slow })} />
          <SwitchRow label="Pages don't load" about="Until you turn this off" checked={preview.failLoading} onChange={(failLoading) => change({ failLoading })} />
          <SwitchRow label="The next save fails" about="Then it works again" checked={preview.failNext} onChange={(failNext) => change({ failNext })} />
          <SwitchRow label="Someone else edits first" about="For the next edit of a task, project, person or setting" checked={preview.staleNext} onChange={(staleNext) => change({ staleNext })} />
        </div>
        <p className="mt-2 text-sm text-muted">To see a rejected file, attach one with “virus” in its name.</p>
      </div>
      <ChoiceTiles<Microsoft> label="Microsoft 365" value={microsoft} onChange={changeMicrosoft} choices={[
        { value: "ready", label: "Works" }, { value: "missing", label: "Not set up" }, { value: "ACCESS_REMOVED", label: "Access removed" }, { value: "NOT_ALLOWED", label: "Not allowed" }, { value: "NOT_ANSWERING", label: "Not answering" },
      ]} />
      <Button look="secondary" icon={RotateCcw} onClick={() => { reset(); loadPage("/"); }}>Start the demo again</Button>
    </div>
  );
}
