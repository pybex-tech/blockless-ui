"use client";

import { ChevronRight, UserPlus, UserSearch } from "lucide-react";
import Link from "next/link";
import { api, type PersonSummary, type Role } from "@/lib/api";
import { count, firstName, ROLE } from "@/lib/format";
import { useFilters, useList, useMe, usePeople, useSearch } from "@/lib/hooks";
import { isAdmin, managesPeople } from "@/lib/permissions";
import { Avatar, PageHeader, Section, Tag } from "@/components/bits";
import { More } from "@/components/more";
import { ButtonLink } from "@/components/ui/button";
import { Chips, FilterSelect, SearchBox } from "@/components/ui/field";
import { Empty, Failed, Loading } from "@/components/ui/states";

export function People() {
  const me = useMe();
  const admin = isAdmin(me);
  const [filters, setFilters] = useFilters("role", "manager");
  const { typed, setTyped, search } = useSearch();
  const everyone = usePeople();
  const list = useList(["people", "list", filters, search], (cursor) =>
    api.people.list({ q: search || undefined, role: (filters.role || undefined) as Role | undefined, managerId: filters.manager || undefined, cursor, limit: 50 }));
  const managers = everyone.data?.filter((person) => managesPeople(person.role)) ?? [];
  const filtered = Boolean(search || filters.role || filters.manager);
  const nameOf = (id: string) => managers.find((person) => person.id === id)?.name;

  return (
    <>
      <PageHeader title={admin ? "People" : "Your team"} about={everyone.data && count(everyone.data.length, "person", "people")} actions={<ButtonLink href="/people/new" icon={UserPlus}>Add person</ButtonLink>} />
      <div className="mb-5 flex flex-wrap gap-2">
        <SearchBox label="Search people" value={typed} onChange={setTyped} className="w-full sm:w-80" />
        {admin && <>
          <Chips label="Role" value={filters.role} onChange={(role) => setFilters({ role })}
            choices={[{ value: "", label: "All" }, { value: "EMPLOYEE", label: "Employees" }, { value: "MANAGER", label: "Managers" }, { value: "ADMIN", label: "Admins" }]} />
          <FilterSelect label="Reports to" value={filters.manager} onChange={(event) => setFilters({ manager: event.target.value })} className="w-full sm:w-52">
            <option value="">Any manager</option>
            {managers.map((person) => <option key={person.id} value={person.id}>{person.name}&apos;s team</option>)}
          </FilterSelect>
        </>}
      </div>
      {list.isPending || (admin && everyone.isPending) ? <Loading /> : !list.items ? <Failed error={list.error} onRetry={list.refetch} />
        : !list.items.length ? <Empty icon={UserSearch} title={filtered ? "Nobody matches" : "Nobody here yet"} action={!filtered && <ButtonLink href="/people/new" look="secondary">Add person</ButtonLink>}>{filtered ? "Try another name or filter." : "Add the first person to your team."}</Empty>
          : admin && !filtered ? <div className="flex flex-col gap-6">{groups(list.items, nameOf).map((group) => <Section key={group.key} title={group.title} count={group.people.length}><Rows people={group.people} /></Section>)}</div>
            : <Rows people={list.items} />}
      <More list={list} />
    </>
  );
}

function groups(people: PersonSummary[], nameOf: (id: string) => string | undefined) {
  const teams = Object.entries(Object.groupBy(people.filter((person) => person.role === "EMPLOYEE"), (person) => person.managerId ?? ""));
  return [
    { key: "admins", title: "Admins", people: people.filter((person) => person.role === "ADMIN") },
    { key: "managers", title: "Managers", people: people.filter((person) => person.role === "MANAGER") },
    ...teams.map(([managerId, own]) => ({ key: managerId, title: `${firstName(nameOf(managerId) ?? "Unknown")}'s team`, people: own! })),
  ].filter((group) => group.people.length);
}

function Rows({ people }: { people: PersonSummary[] }) {
  return (
    <ul className="card overflow-hidden">
      {people.map((person) => (
        <li key={person.id} className="relative flex min-h-17 items-center gap-3 border-b border-line px-4 last:border-0 hover:bg-page/60 sm:px-5">
          <Avatar person={person} />
          <span className="min-w-0 flex-1">
            <Link href={`/people/${person.id}`} className="block truncate font-semibold after:absolute after:inset-0">{person.name}</Link>
            <span className="block text-sm text-muted">{person.role === "ADMIN" ? "All teams and projects" : person.projectCount ? count(person.projectCount, "project") : "No projects yet"}</span>
          </span>
          {person.status === "INVITED" && <Tag look="yellow">Invited</Tag>}
          <Tag look={person.role === "ADMIN" ? "dark" : person.role === "MANAGER" ? "blue" : "plain"} className="max-sm:hidden">{ROLE[person.role]}</Tag>
          <ChevronRight aria-hidden className="size-5 text-edge" />
        </li>
      ))}
    </ul>
  );
}
