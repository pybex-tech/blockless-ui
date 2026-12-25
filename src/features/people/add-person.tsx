"use client";

import { useRouter } from "next/navigation";
import { useState, type SubmitEvent } from "react";
import { api, ApiError, type Role } from "@/lib/api";
import { firstName, isPhone, normalPhone, ROLE } from "@/lib/format";
import { useAction, useMe, usePeople, useProjects, useSubmitKey } from "@/lib/hooks";
import { isAdmin, managesPeople } from "@/lib/permissions";
import { PageHeader, ProjectTile } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { ChoiceTiles, SelectField, TextField } from "@/components/ui/field";
import { Failed, FormError, Loading } from "@/components/ui/states";

export const ABOUT_ROLE: Record<Role, string> = {
  EMPLOYEE: "Posts updates, creates tasks and comments.",
  MANAGER: "Also sees the whole team, its updates and location, and creates projects.",
  ADMIN: "Also changes roles and settings, and sees every team and project.",
};
export const isEmail = (email: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);

export function AddPerson() {
  const { bfcacheId } = useRouter();
  return <AddPersonForm key={bfcacheId} />;
}

function AddPersonForm() {
  const router = useRouter();
  const me = useMe();
  const admin = isAdmin(me);
  const people = usePeople(admin);
  const projects = useProjects();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [workEmail, setWorkEmail] = useState("");
  const [role, setRole] = useState<Role>("EMPLOYEE");
  const [managerId, setManagerId] = useState(me.id);
  const [projectIds, setProjectIds] = useState<string[]>([]);
  const [tried, setTried] = useState(false);
  const key = useSubmitKey();
  const add = useAction(() => api.people.add({
    name, phone: normalPhone(phone), role, managerId: managerId || undefined, projectIds, workEmail: workEmail.trim() || undefined,
  }, key.get()), {
    quiet: true, done: `Invite sent to ${firstName(name)}`, onDone: (person) => { key.renew(); router.push(`/people/${person.id}`); },
  });
  const fields = add.error instanceof ApiError ? add.error.fields : {};
  const problems = {
    name: name.trim() ? undefined : "Enter their name",
    phone: isPhone(normalPhone(phone)) ? undefined : "Enter a mobile number, such as +91 98765 43210",
    workEmail: !workEmail.trim() || isEmail(workEmail.trim()) ? undefined : "Enter an e-mail address, or leave this empty",
    manager: role === "EMPLOYEE" && !managerId ? "Choose who they report to" : undefined,
  };
  const shown: Partial<typeof problems> = tried ? problems : {};
  // Managers can only add people to projects they manage
  const own = projects.data?.filter((project) => admin || project.managerId === me.id) ?? [];

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (!Object.values(problems).some(Boolean)) add.mutate();
  }

  if (projects.isPending || (admin && people.isPending)) return <Loading />;
  if (projects.isError || people.isError) return <Failed error={projects.error ?? people.error} onRetry={() => { void projects.refetch(); void people.refetch(); }} />;
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Add person" about="They get a text message and sign in with their mobile number." />
      <form noValidate onSubmit={submit} className="card flex flex-col gap-6 p-5 sm:p-7">
        <TextField label="Full name" autoComplete="off" value={name} maxLength={100} onChange={(event) => setName(event.target.value)} error={shown.name ?? fields.name} />
        <TextField label="Mobile number" type="tel" autoComplete="off" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+91 98765 43210" error={shown.phone ?? fields.phone} />
        <TextField label="Work e-mail" optional type="email" autoComplete="off" value={workEmail} onChange={(event) => setWorkEmail(event.target.value)} error={shown.workEmail ?? fields.workEmail}
          hint="Their Microsoft 365 account. Used for leave, shifts and Teams messages." />
        {admin ? <>
          <ChoiceTiles label="Role" value={role} onChange={setRole} className="grid-cols-3" hint={ABOUT_ROLE[role]} choices={(["EMPLOYEE", "MANAGER", "ADMIN"] as Role[]).map((value) => ({ value, label: ROLE[value] }))} />
          <SelectField label="Reports to" optional={role !== "EMPLOYEE"} value={managerId} onChange={(event) => setManagerId(event.target.value)} error={shown.manager}>
            {role !== "EMPLOYEE" && <option value="">Nobody</option>}
            {people.data?.filter((person) => managesPeople(person.role)).map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
          </SelectField>
        </> : <p className="rounded-control bg-page px-4 py-3 text-[15px] text-muted">They join your team as an employee. Only an admin can add managers, or people to other teams.</p>}
        {own.length > 0 && (
          <fieldset>
            <legend className="mb-2 text-[15px] font-semibold">Projects <span className="font-normal text-muted">(optional)</span></legend>
            <div className="grid gap-x-4 sm:grid-cols-2">
              {own.map((project) => (
                <label key={project.id} className="flex min-h-12 items-center gap-3">
                  <input type="checkbox" className="size-5.5 shrink-0 accent-blue" checked={projectIds.includes(project.id)}
                    onChange={(event) => setProjectIds(event.target.checked ? [...projectIds, project.id] : projectIds.filter((id) => id !== project.id))} />
                  <ProjectTile project={project} size="sm" /><span className="truncate">{project.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <FormError error={add.error} />
        <Button type="submit" busy={add.isPending} className="sm:self-start">Send invite</Button>
      </form>
    </div>
  );
}
