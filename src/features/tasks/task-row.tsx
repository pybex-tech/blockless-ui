"use client";

import { CheckCheck, MessageSquare } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Task } from "@/lib/api";
import { cn } from "@/lib/cn";
import { relativeDayInText } from "@/lib/format";
import { useToday } from "@/lib/hooks";
import { Avatar, ProjectTile, StatusBadge } from "@/components/bits";

export const isOpen = (task: Pick<Task, "status">) => task.status !== "COMPLETED" && task.status !== "CANCELLED";

export function Due({ task, today }: { task: Pick<Task, "status" | "dueDate">; today: string }) {
  const late = isOpen(task) && task.dueDate < today;
  return <span className={late ? "font-semibold text-red" : undefined}>{late ? "Was due" : "Due"} {relativeDayInText(task.dueDate, today)}</span>;
}

export function TaskRow({ task, showProject = true, showAssignee, action }: { task: Task; showProject?: boolean; showAssignee?: boolean; action?: ReactNode }) {
  const today = useToday();
  return (
    <li className="relative flex flex-wrap items-center gap-x-3 gap-y-2.5 border-b border-line px-4 py-3.5 last:border-0 hover:bg-page/60 sm:flex-nowrap sm:px-5">
      {showAssignee ? <Avatar person={task.assignee} className="max-sm:self-start" /> : <ProjectTile project={task.project} className="max-sm:self-start" />}
      <div className="min-w-0 flex-1 basis-[calc(100%-4rem)] sm:basis-0">
        <Link href={`/tasks/${task.id}`} className={cn("font-semibold after:absolute after:inset-0", task.status === "CANCELLED" && "text-muted line-through")}>{task.name}</Link>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[15px] text-muted">
          {showProject && <span>{task.project.name}</span>}
          {showAssignee && <span>{task.assignee.name}</span>}
          <Due task={task} today={today} />
          {task.commentCount > 0 && <span className="inline-flex items-center gap-1"><MessageSquare aria-hidden className="size-4" />{task.commentCount}<span className="sr-only"> comments</span></span>}
          {task.updatedToday && <span className="inline-flex items-center gap-1 text-green"><CheckCheck aria-hidden className="size-4" />Updated today</span>}
        </p>
      </div>
      <div className="flex items-center gap-3 max-sm:w-full max-sm:justify-between max-sm:pl-13">
        <StatusBadge status={task.status} />
        {action && <div className="relative z-10">{action}</div>}
      </div>
    </li>
  );
}
