"use client";

import { useQuery } from "@tanstack/react-query";
import { Ban, Pencil, SquarePen, UserRoundPen } from "lucide-react";
import Link from "next/link";
import { use, useState, type ReactNode, type SubmitEvent } from "react";
import { api, ApiError, type Task } from "@/lib/api";
import { cn } from "@/lib/cn";
import { firstName, longDay } from "@/lib/format";
import { useAction, useMe, useToday } from "@/lib/hooks";
import { canEditTask, canPostUpdate, managesPeople } from "@/lib/permissions";
import { Avatar, Avatars, PageHeader, StatusBadge, Tag } from "@/components/bits";
import { Button, ButtonLink } from "@/components/ui/button";
import { Confirm, Dialog, useOpen } from "@/components/ui/dialog";
import { TextArea, TextField } from "@/components/ui/field";
import { Failed, FormError, Loading } from "@/components/ui/states";
import { AssigneeTiles } from "./assignee-tiles";
import { isOpen } from "./task-row";
import { Thread } from "./thread";

export function TaskPage({ params }: { params: Promise<{ taskId: string }> }) {
  const { taskId } = use(params);
  const task = useQuery({ queryKey: ["tasks", taskId], queryFn: () => api.tasks.get(taskId) });
  if (task.isPending) return <Loading />;
  if (!task.data) return <Failed error={task.error} onRetry={task.refetch} />;
  return <Details task={task.data} />;
}

function Details({ task }: { task: Task }) {
  const me = useMe();
  const today = useToday();
  const [editing, setEditing] = useOpen();
  const [assigning, setAssigning] = useOpen();
  const [cancelling, setCancelling] = useOpen();
  const project = useQuery({ queryKey: ["projects", task.project.id], queryFn: () => api.projects.get(task.project.id) });
  const members = useQuery({ queryKey: ["projects", task.project.id, "members"], queryFn: () => api.projects.members(task.project.id) });
  const cancel = useAction(() => api.tasks.cancel(task.id), { done: "Task cancelled", quiet: true, onDone: () => setCancelling(false) });
  const archived = project.data?.status === "ARCHIVED";
  const mayEdit = canEditTask(me, task) && task.status !== "CANCELLED";
  const mayPost = canPostUpdate(me, task) && task.status !== "CANCELLED" && !archived;
  const mayAssign = isOpen(task) && !archived;
  const late = isOpen(task) && task.dueDate < today;

  return (
    <>
      <PageHeader title={task.name} about={<Link href={`/projects/${task.project.id}`} className="hover:underline">{task.project.name}</Link>} actions={<>
        {mayEdit && <Button look="secondary" icon={Pencil} onClick={() => setEditing(true)}>Edit</Button>}
        {mayPost && <ButtonLink href={`/updates/new?task=${task.id}`} icon={SquarePen}>Add update</ButtonLink>}
      </>} />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="thread" className="card p-5 max-lg:order-2 sm:p-7">
          <h2 id="thread" className="mb-5 text-lg">Updates and comments</h2>
          <Thread task={task} closed={archived} />
        </section>
        <aside className="card grid grid-cols-2 gap-x-4 divide-line px-5 py-1.5 lg:flex lg:flex-col lg:divide-y">
          <Fact label="Status"><StatusBadge status={task.status} /></Fact>
          <Fact label="Due"><span className={late ? "font-semibold text-red" : "font-semibold"}>{longDay(task.dueDate)}{late && " (late)"}</span></Fact>
          <Fact label="Assigned to" wide>
            <span className="flex items-center gap-2.5">
              <Avatar person={task.assignee} size="sm" />
              <span className="min-w-0 flex-1 truncate font-semibold">{task.assignee.id === me.id ? "You" : task.assignee.name}</span>
              {mayAssign && <Button look="quiet" size="sm" icon={UserRoundPen} onClick={() => setAssigning(true)} className="-mr-2.5 px-2.5">Change</Button>}
            </span>
          </Fact>
          {task.details && <Fact label="Details" wide><p className="wrap-anywhere whitespace-pre-line">{task.details}</p></Fact>}
          <Fact label="Created by">{task.creator.id === me.id ? "You" : task.creator.name}</Fact>
          {members.data && (
            <Fact label="People on this project">
              <span className="lg:hidden"><Avatars people={members.data.items} /></span>
              <ul className="flex flex-col gap-2 max-lg:hidden">
                {members.data.items.map((member) => (
                  <li key={member.id} className="flex items-center gap-2.5">
                    <Avatar person={member} size="sm" /><span className="min-w-0 flex-1 truncate">{member.name}</span>
                    {managesPeople(member.role) && <Tag look="blue">{member.role === "ADMIN" ? "Admin" : "Manager"}</Tag>}
                  </li>
                ))}
              </ul>
            </Fact>
          )}
          {mayEdit && isOpen(task) && <div className="col-span-2 py-2"><Button look="quiet" size="sm" icon={Ban} className="-ml-3.5 text-red hover:bg-coral-tint" onClick={() => setCancelling(true)}>Cancel this task</Button></div>}
        </aside>
      </div>

      <Dialog open={editing} onOpenChange={setEditing} title="Edit task"><EditForm task={task} onDone={() => setEditing(false)} /></Dialog>
      <Dialog open={assigning} onOpenChange={setAssigning} title="Give this task to someone else" about={`They get a notification${task.assignee.id === me.id ? "." : `, and so does ${firstName(task.assignee.name)}.`}`}>
        <ReassignForm task={task} onDone={() => setAssigning(false)} />
      </Dialog>
      <Confirm open={cancelling} onOpenChange={setCancelling} title="Cancel this task?" action="Cancel the task" busy={cancel.isPending} onConfirm={() => cancel.mutate()} error={<FormError error={cancel.error} />}>
        <p>It disappears from everyone&apos;s open tasks. Its updates and comments stay. This can&apos;t be undone.</p>
      </Confirm>
    </>
  );
}

function Fact({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return <div className={cn("py-3 lg:py-3.5", wide && "max-lg:col-span-2")}><p className="mb-1.5 text-sm text-muted">{label}</p>{children}</div>;
}

function EditForm({ task, onDone }: { task: Task; onDone: () => void }) {
  const today = useToday();
  const [start, setStart] = useState(task);
  const [name, setName] = useState(task.name);
  const [details, setDetails] = useState(task.details ?? "");
  const [dueDate, setDueDate] = useState(task.dueDate);
  const save = useAction(() => api.tasks.change(task.id, start.version, { name, details, dueDate: dueDate === start.dueDate ? undefined : dueDate }), { done: "Task saved", quiet: true, onDone });
  const reload = useAction(() => api.tasks.get(task.id), {
    onDone: (latest) => { setStart(latest); setName(latest.name); setDetails(latest.details ?? ""); setDueDate(latest.dueDate); save.reset(); },
  });
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (name.trim() && dueDate) save.mutate();
  }
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <TextField label="Task name" value={name} maxLength={200} onChange={(event) => setName(event.target.value)} error={name.trim() ? undefined : "Give the task a name"} />
      <TextArea label="Details" optional value={details} maxLength={5000} rows={4} onChange={(event) => setDetails(event.target.value)} />
      <TextField label="Due date" type="date" min={start.dueDate < today ? start.dueDate : today} value={dueDate} onChange={(event) => setDueDate(event.target.value)}
        error={!dueDate ? "Choose a due date" : save.error instanceof ApiError && save.error.code === "DUE_DATE_PAST" ? save.error.message : undefined} />
      <FormError error={save.error} onReload={() => reload.mutate()} />
      <Button type="submit" busy={save.isPending || reload.isPending}>Save</Button>
    </form>
  );
}

function ReassignForm({ task, onDone }: { task: Task; onDone: () => void }) {
  const [version, setVersion] = useState(task.version);
  const [assigneeId, setAssigneeId] = useState(task.assignee.id);
  const members = useQuery({ queryKey: ["projects", task.project.id, "members"], queryFn: () => api.projects.members(task.project.id) });
  const save = useAction(() => api.tasks.reassign(task.id, version, assigneeId), { quiet: true, done: (saved) => `${saved.assignee.name} has this task now`, onDone });
  const reload = useAction(() => api.tasks.get(task.id), { onDone: (latest) => { setVersion(latest.version); setAssigneeId(latest.assignee.id); save.reset(); } });
  if (!members.data) return members.isError ? <Failed error={members.error} onRetry={members.refetch} /> : <Loading rows={1} />;
  return (
    <form className="flex flex-col gap-5" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
      <AssigneeTiles label="Who does it now?" members={members.data.items} value={assigneeId} onChange={setAssigneeId} />
      <FormError error={save.error} onReload={() => reload.mutate()} />
      <Button type="submit" busy={save.isPending} disabled={assigneeId === task.assignee.id}>Give them the task</Button>
    </form>
  );
}
