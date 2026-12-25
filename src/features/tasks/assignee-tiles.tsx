"use client";

import type { Member } from "@/lib/api";
import { firstName } from "@/lib/format";
import { useMe } from "@/lib/hooks";
import { Avatar } from "@/components/bits";
import { ChoiceTiles } from "@/components/ui/field";

export function AssigneeTiles({ members, value, onChange, error, label = "Assign to" }: { members: Member[]; value: string | null; onChange: (id: string) => void; error?: string; label?: string }) {
  const me = useMe();
  const sameFirstName = (name: string) => members.filter((member) => firstName(member.name) === firstName(name)).length > 1;
  return (
    <ChoiceTiles label={label} value={value} onChange={onChange} error={error} className="sm:grid-cols-3"
      choices={members.map((member) => ({
        value: member.id,
        label: <><Avatar person={member} size="sm" /><span className="truncate">{member.id === me.id ? "Me" : sameFirstName(member.name) ? member.name : firstName(member.name)}</span></>,
      }))} />
  );
}
