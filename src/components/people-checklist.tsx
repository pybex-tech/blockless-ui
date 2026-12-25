"use client";

import { useState } from "react";
import type { PersonSummary } from "@/lib/api";
import { ROLE } from "@/lib/format";
import { Avatar } from "./bits";
import { SearchBox } from "./ui/field";

/** Pick any number of people. */
export function PeopleChecklist({ label, people, chosen, onChange }: { label: string; people: PersonSummary[]; chosen: string[]; onChange: (ids: string[]) => void }) {
  const [search, setSearch] = useState("");
  const shown = people.filter((person) => person.name.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-[15px] font-semibold">{label}{chosen.length > 0 && <span className="font-normal text-muted"> · {chosen.length} chosen</span>}</legend>
      {people.length > 6 && <SearchBox label="Search people" value={search} onChange={setSearch} className="mb-2" />}
      <div className="max-h-80 overflow-y-auto rounded-control ring-1 ring-line ring-inset">
        {shown.map((person) => (
          <label key={person.id} className="flex min-h-14 items-center gap-3 border-b border-line px-3.5 last:border-0 hover:bg-page">
            <input type="checkbox" checked={chosen.includes(person.id)} className="size-5.5 shrink-0 accent-blue"
              onChange={(event) => onChange(event.target.checked ? [...chosen, person.id] : chosen.filter((id) => id !== person.id))} />
            <Avatar person={person} size="sm" />
            <span className="min-w-0 flex-1 truncate font-medium">{person.name}</span>
            <span className="text-sm text-muted">{person.status === "INVITED" ? "Invited" : ROLE[person.role]}</span>
          </label>
        ))}
        {!shown.length && <p className="px-4 py-6 text-center text-muted">{people.length ? "Nobody has that name." : "There is nobody to add yet."}</p>}
      </div>
    </fieldset>
  );
}
