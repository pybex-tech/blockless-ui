"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type SubmitEvent } from "react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { addDays } from "@/lib/dates";
import { firstName } from "@/lib/format";
import { useAction, useMe, useProjects, useSubmitKey, useToday } from "@/lib/hooks";
import { PageHeader } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { SelectField, TextArea, TextField } from "@/components/ui/field";
import { Failed, FormError, Loading } from "@/components/ui/states";
import { AssigneeTiles } from "./assignee-tiles";

export function NewTask() {
  const { bfcacheId } = useRouter();
  const params = useSearchParams();
  return <NewTaskForm key={bfcacheId} startProject={params.get("project")} startAssignee={params.get("person")} />;
}

function NewTaskForm({ startProject, startAssignee }: { startProject: string | null; startAssignee: string | null }) {
  const router = useRouter();
  const me = useMe();
  const today = useToday();
  const projects = useProjects();
  const [chosenProject, setProjectId] = useState(startProject);
  const [name, setName] = useState("");
  const [details, setDetails] = useState("");
  const [assignee, setAssigneeId] = useState(startAssignee);
  const [dueDate, setDueDate] = useState(addDays(today, 1));
  const [tried, setTried] = useState(false);
  const key = useSubmitKey();
  const projectId = chosenProject ?? (projects.data?.length === 1 ? projects.data[0].id : null);
  const members = useQuery({ queryKey: ["projects", projectId, "members"], queryFn: () => api.projects.members(projectId!), enabled: projectId !== null });
  const assigneeId = members.data?.items.some((member) => member.id === assignee) ? assignee : null;
  const chosen = members.data?.items.find((member) => member.id === assigneeId);

  const problems = {
    project: projectId ? undefined : "Choose a project",
    name: name.trim() ? undefined : "Give the task a name",
    assignee: assigneeId ? undefined : "Choose who does this",
    dueDate: !dueDate ? "Choose a due date" : dueDate < today ? "The due date has already passed" : undefined,
  };
  const shown = tried ? problems : {} as Partial<typeof problems>;

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (Object.values(problems).some(Boolean)) return;
    save.mutate();
  }
  const save = useAction(() => api.tasks.create({ projectId: projectId!, name, details: details || undefined, assigneeId: assigneeId!, dueDate }, key.get()), {
    quiet: true,
    onDone: (task) => {
      key.renew();
      toast.success(task.assignee.id === me.id ? "Task created" : `Task created. ${firstName(task.assignee.name)} gets a notification.`);
      router.push(`/tasks/${task.id}`);
    },
  });

  if (projects.isPending) return <Loading />;
  if (projects.isError) return <Failed error={projects.error} onRetry={projects.refetch} />;
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="New task" />
      <form noValidate onSubmit={submit} className="card flex flex-col gap-6 p-5 sm:p-7">
        <SelectField label="Project" value={projectId ?? ""} onChange={(event) => setProjectId(event.target.value)} error={shown.project}>
          <option value="" disabled>Choose a project</option>
          {projects.data.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
        </SelectField>
        <TextField label="Task name" value={name} maxLength={200} onChange={(event) => setName(event.target.value)} placeholder="Check the labels at dock 3"
          error={shown.name ?? (save.error instanceof ApiError ? save.error.fields.name : undefined)} />
        <TextArea label="Details" optional value={details} maxLength={5000} onChange={(event) => setDetails(event.target.value)} />
        {projectId && (members.isPending ? <Loading rows={1} />
          : members.isError ? <Failed error={members.error} onRetry={members.refetch} />
            : <AssigneeTiles members={members.data.items} value={assigneeId} onChange={setAssigneeId} error={shown.assignee} />)}
        <TextField label="Due date" type="date" min={today} value={dueDate} onChange={(event) => setDueDate(event.target.value)} error={shown.dueDate} className="sm:max-w-60" />
        <FormError error={save.error} />
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" busy={save.isPending} className="max-sm:w-full">Create task</Button>
          {chosen && chosen.id !== me.id && <p className="text-[15px] text-muted">{firstName(chosen.name)} will get a notification.</p>}
        </div>
      </form>
    </div>
  );
}
