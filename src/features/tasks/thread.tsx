"use client";

import { useQuery } from "@tanstack/react-query";
import { SendHorizontal, Trash2 } from "lucide-react";
import { useState } from "react";
import { api, type Task, type ThreadEntry } from "@/lib/api";
import { cn } from "@/lib/cn";
import { dayAndTime } from "@/lib/format";
import { loadAll, useAction, useMe, useSubmitKey, useZone } from "@/lib/hooks";
import { canDeleteComment, managesPeople } from "@/lib/permissions";
import { Avatar, StatusBadge, Tag } from "@/components/bits";
import { AttachButton, AttachmentList, Files, useAttachments } from "@/components/files";
import { Button } from "@/components/ui/button";
import { Confirm, useOpen } from "@/components/ui/dialog";
import { Failed, FormError, Loading } from "@/components/ui/states";

/** Updates and comments of one task, oldest first. */
export function Thread({ task, closed }: { task: Task; closed: boolean }) {
  const list = useQuery({ queryKey: ["thread", task.id], queryFn: () => loadAll((cursor) => api.updates.thread(task.id, { cursor, limit: 100 })) });
  if (list.isPending) return <Loading rows={2} />;
  if (!list.data) return <Failed error={list.error} onRetry={list.refetch} />;
  return (
    <>
      {list.data.length === 0 && <p className="py-4 text-muted">No updates or comments yet.</p>}
      <ol className="flex flex-col gap-5">{list.data.map((entry) => <Entry key={entry.id} entry={entry} taskId={task.id} />)}</ol>
      {closed ? <p className="mt-6 rounded-control bg-page px-4 py-3 text-muted">This project is archived, so nothing new can be posted.</p> : <CommentBox task={task} />}
    </>
  );
}

function Entry({ entry, taskId }: { entry: ThreadEntry; taskId: string }) {
  const me = useMe();
  const zone = useZone();
  const [asking, setAsking] = useOpen();
  const remove = useAction(() => api.updates.deleteComment(taskId, entry.id), { done: "Comment deleted", quiet: true, onDone: () => setAsking(false) });
  const lead = managesPeople(entry.person.role);
  return (
    <li className="flex gap-3">
      <Avatar person={entry.person} />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="font-semibold">{entry.person.id === me.id ? "You" : entry.person.name}</span>
          {lead && <Tag look="blue">{entry.person.role === "ADMIN" ? "Admin" : "Manager"}</Tag>}
          <time dateTime={entry.postedAt} className="text-sm text-muted">{dayAndTime(entry.postedAt, zone)}</time>
        </p>
        {entry.kind === "UPDATE" && <StatusBadge status={entry.status!} />}
        {entry.text && (
          <p className={cn("max-w-full rounded-[4px_18px_18px_18px] px-4 py-3 wrap-anywhere whitespace-pre-line",
            entry.status === "BLOCKED" ? "bg-coral-tint" : lead ? "bg-blue-tint" : "bg-page")}>{entry.text}</p>
        )}
        <Files ids={entry.fileIds} />
        {entry.kind === "COMMENT" && canDeleteComment(me, entry.person.id) && (
          <button type="button" onClick={() => setAsking(true)} className="-ml-2 inline-flex min-h-9 items-center gap-1.5 rounded-chip px-2 text-sm font-medium text-muted hover:bg-page hover:text-red"><Trash2 aria-hidden className="size-4" />Delete</button>
        )}
      </div>
      <Confirm open={asking} onOpenChange={setAsking} title="Delete this comment?" action="Delete comment" busy={remove.isPending} onConfirm={() => remove.mutate()} error={<FormError error={remove.error} />}>
        <p>Everyone on this task stops seeing it, along with its files.</p>
      </Confirm>
    </li>
  );
}

function CommentBox({ task }: { task: Task }) {
  const [text, setText] = useState("");
  const attachments = useAttachments(task.project.id);
  const key = useSubmitKey();
  const send = useAction(() => api.updates.comment(task.id, { text: text.trim() || undefined, fileIds: attachments.fileIds }, key.get()), {
    onDone: () => { key.renew(); setText(""); attachments.clear(); },
  });
  const empty = !text.trim() && !attachments.fileIds.length;
  return (
    <form className="mt-6 flex flex-col gap-3 border-t border-line pt-5" onSubmit={(event) => { event.preventDefault(); if (!empty && !attachments.busy) send.mutate(); }}>
      <AttachmentList attachments={attachments} />
      <div className="flex items-end gap-1 rounded-[16px] border-[1.5px] border-edge bg-white p-1.5 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-blue-mid">
        <AttachButton attachments={attachments} className="size-11 min-h-11 shrink-0" />
        <textarea aria-label="Write a comment" placeholder="Write a comment" rows={1} maxLength={2000} value={text} onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) event.currentTarget.form?.requestSubmit(); }}
          className="field-sizing-content max-h-48 min-h-11 flex-1 resize-none bg-transparent px-1 py-2.5 outline-none" />
        <Button type="submit" aria-label="Send comment" icon={SendHorizontal} busy={send.isPending} disabled={empty || attachments.busy} className="size-11 min-h-11 px-0" />
      </div>
    </form>
  );
}
