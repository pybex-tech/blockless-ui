"use client";

import { useRouter } from "next/navigation";
import { useState, type SubmitEvent } from "react";
import { api, ApiError } from "@/lib/api";
import { useAction, useMe, usePeople, useSubmitKey } from "@/lib/hooks";
import { isAdmin, managesPeople } from "@/lib/permissions";
import { PageHeader } from "@/components/bits";
import { PeopleChecklist } from "@/components/people-checklist";
import { Button } from "@/components/ui/button";
import { SelectField, TextArea, TextField } from "@/components/ui/field";
import { Failed, FormError, Loading } from "@/components/ui/states";

export function NewProject() {
  const { bfcacheId } = useRouter();
  return <NewProjectForm key={bfcacheId} />;
}

function NewProjectForm() {
  const router = useRouter();
  const me = useMe();
  const people = usePeople();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [managerId, setManagerId] = useState(me.id);
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [tried, setTried] = useState(false);
  const key = useSubmitKey();
  const create = useAction(() => api.projects.create({ name, description: description || undefined, managerId, memberIds }, key.get()), {
    quiet: true, done: "Project created", onDone: (project) => { key.renew(); router.push(`/projects/${project.id}`); },
  });
  if (people.isPending) return <Loading />;
  if (people.isError) return <Failed error={people.error} onRetry={people.refetch} />;
  const managers = people.data.filter((person) => managesPeople(person.role));

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (name.trim()) create.mutate();
  }
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="New project" />
      <form noValidate onSubmit={submit} className="card flex flex-col gap-6 p-5 sm:p-7">
        <TextField label="Project name" value={name} maxLength={100} onChange={(event) => setName(event.target.value)}
          error={tried && !name.trim() ? "Give the project a name" : create.error instanceof ApiError ? create.error.fields.name : undefined} />
        <TextArea label="Description" optional value={description} maxLength={2000} onChange={(event) => setDescription(event.target.value)} />
        {isAdmin(me)
          ? <SelectField label="Manager" value={managerId} onChange={(event) => setManagerId(event.target.value)}>{managers.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</SelectField>
          : <TextField label="Manager" value={me.name} disabled hint="You manage the projects you create." />}
        <PeopleChecklist label="People" people={people.data.filter((person) => person.id !== managerId)} chosen={memberIds} onChange={setMemberIds} />
        <FormError error={create.error} />
        <Button type="submit" busy={create.isPending} className="sm:self-start">Create project</Button>
      </form>
    </div>
  );
}
