"use client";

import { ClipboardCheck, Paperclip } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type SubmitEvent } from "react";
import { api, type Task, type UpdateStatus } from "@/lib/api";
import { firstName, relativeDayInText, STATUS } from "@/lib/format";
import { useAction, useList, useMe, useSubmitKey, useToday } from "@/lib/hooks";
import { PageHeader, StatusIcon } from "@/components/bits";
import { AttachButton, AttachmentList, useAttachments } from "@/components/files";
import { Button, ButtonLink } from "@/components/ui/button";
import { ChoiceTiles, SelectField, TextArea } from "@/components/ui/field";
import { Empty, Failed, FormError, Loading } from "@/components/ui/states";
import { isOpen } from "../tasks/task-row";

const CHOICES: UpdateStatus[] = ["ON_TRACK", "COMPLETED", "PENDING", "BLOCKED"];

export function NewUpdate() {
  const { bfcacheId } = useRouter();
  const start = useSearchParams().get("task");
  const list = useList(["tasks", "to-update"], (cursor) => api.tasks.list({ assigneeId: "me", cursor, limit: 100 }));
  if (list.isPending) return <Loading />;
  if (!list.items) return <Failed error={list.error} onRetry={list.refetch} />;
  if (!list.items.length) {
    return <Empty wholePage icon={ClipboardCheck} title="You have no open tasks" action={<ButtonLink href="/tasks/new">New task</ButtonLink>}>An update is always about one of your tasks.</Empty>;
  }
  return <NewUpdateForm key={`${bfcacheId}${start}`} tasks={list.items} start={start} />;
}

function NewUpdateForm({ tasks, start }: { tasks: Task[]; start: string | null }) {
  const router = useRouter();
  const me = useMe();
  const today = useToday();
  const [taskId, setTaskId] = useState(() => tasks.find((task) => task.id === start)?.id ?? tasks.find((task) => isOpen(task) && !task.updatedToday)?.id ?? tasks[0].id);
  const [status, setStatus] = useState<UpdateStatus | null>(null);
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const task = tasks.find((one) => one.id === taskId) ?? tasks[0];
  // Files belong to a project, so they have to be picked again when the task is in another one
  const attachments = useAttachments(task.project.id);
  const key = useSubmitKey();
  const blocked = status === "BLOCKED";
  const post = useAction(() => api.updates.post({ taskId: task.id, status: status!, note: note.trim() || undefined, fileIds: attachments.fileIds }, key.get()), {
    quiet: true, done: "Update posted",
    onDone: () => { key.renew(); router.push(`/tasks/${task.id}`); },
  });

  function chooseTask(id: string) {
    const next = tasks.find((one) => one.id === id)!;
    if (next.project.id !== task.project.id) attachments.items.forEach(attachments.remove);
    setTaskId(id);
  }
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (status && !(blocked && !note.trim()) && !attachments.busy) post.mutate();
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Add today's update" />
      <form noValidate onSubmit={submit} className="card flex flex-col gap-6 p-5 sm:p-7">
        <SelectField label="Task" value={task.id} onChange={(event) => chooseTask(event.target.value)}
          hint={`Due ${relativeDayInText(task.dueDate, today)}${task.updatedToday ? ". You already posted an update on this today, and can post another." : ""}`}>
          {Object.entries(Object.groupBy(tasks, (one) => one.project.name)).map(([project, own]) => (
            <optgroup key={project} label={project}>{own!.map((one) => <option key={one.id} value={one.id}>{one.name}</option>)}</optgroup>
          ))}
        </SelectField>
        <ChoiceTiles label="How is it going?" value={status} onChange={setStatus} error={tried && !status ? "Choose how it's going" : undefined}
          choices={CHOICES.map((value) => ({ value, label: <><StatusIcon status={value} />{STATUS[value]}</> }))} />
        <TextArea label={blocked ? "What is stopping you?" : "Note"} optional={!blocked} rows={4} maxLength={2000} value={note} onChange={(event) => setNote(event.target.value)}
          placeholder={blocked ? "Say what you need, and from whom" : "What did you get done?"} error={tried && blocked && !note.trim() ? "Say what is blocking this task" : undefined} />
        <div className="flex flex-col gap-3">
          <AttachmentList attachments={attachments} />
          <AttachButton attachments={attachments} className="border-2 border-dashed border-edge px-4">Add photo or file</AttachButton>
          <p className="flex items-center gap-1.5 text-sm text-muted"><Paperclip aria-hidden className="size-4" />JPEG, PNG, HEIC or PDF, up to 10 MB each</p>
        </div>
        <FormError error={post.error} />
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" busy={post.isPending} disabled={attachments.busy} className="max-sm:w-full">{attachments.busy ? "Waiting for files" : "Post update"}</Button>
          <p className="min-w-0 flex-1 basis-56 text-[15px] text-muted">{me.managerName ? `${firstName(me.managerName)} and people on this task will be notified.` : "People on this task will be notified."}</p>
        </div>
      </form>
    </div>
  );
}
