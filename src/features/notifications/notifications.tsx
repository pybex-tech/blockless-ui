"use client";

import { AlarmClock, BellOff, CheckCheck, ClipboardList, MessageCircle, MessageSquareText, Settings2, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { api, type Notification, type NotificationPage, type Topic } from "@/lib/api";
import { cn } from "@/lib/cn";
import { ago, count, dayAndTime } from "@/lib/format";
import { useAction, useList, useZone } from "@/lib/hooks";
import { Avatar, PageHeader, Section } from "@/components/bits";
import { More } from "@/components/more";
import { Button, ButtonLink } from "@/components/ui/button";
import { Empty, Failed, Loading } from "@/components/ui/states";

const ICONS: Record<Topic, LucideIcon> = { TASKS: ClipboardList, UPDATES: MessageSquareText, COMMENTS: MessageCircle, REMINDERS: AlarmClock };

export function Notifications() {
  const list = useList<Notification, NotificationPage>(["notifications", "list"], (cursor) => api.notifications.list({ cursor }));
  const readAll = useAction(() => api.notifications.markAllRead(), { done: "All marked as read" });
  const unread = list.data?.pages[0].unreadCount ?? 0;
  const groups = [
    { title: "New", items: list.items?.filter((one) => !one.read) ?? [] },
    { title: "Earlier", items: list.items?.filter((one) => one.read) ?? [] },
  ].filter((group) => group.items.length);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Notifications" about={list.data && (unread ? `${count(unread, "notification")} not read` : "You're all caught up")} actions={<>
        {unread > 0 && <Button look="secondary" icon={CheckCheck} busy={readAll.isPending} onClick={() => readAll.mutate()}>Mark all read</Button>}
        <ButtonLink href="/profile/notifications" look="secondary" icon={Settings2}>Settings</ButtonLink>
      </>} />
      {list.isPending ? <Loading /> : !list.items ? <Failed error={list.error} onRetry={list.refetch} />
        : !groups.length ? <Empty icon={BellOff} title="Nothing yet">New tasks, comments and updates show up here.</Empty>
          : <div className="flex flex-col gap-6">{groups.map((group) => (
            <Section key={group.title} title={group.title}><ul className="card overflow-hidden">{group.items.map((one) => <Row key={one.id} notification={one} />)}</ul></Section>
          ))}</div>}
      <More list={list} />
    </div>
  );
}

function Row({ notification }: { notification: Notification }) {
  const router = useRouter();
  const zone = useZone();
  const { actor, task, read } = notification;
  const markRead = useAction((id: string) => api.notifications.markRead(id));
  const Icon = ICONS[notification.topic];
  function open() {
    if (!read) markRead.mutate(notification.id);
    router.push(task ? `/tasks/${task.id}` : "/updates/new");
  }
  return (
    <li className={cn("flex items-start border-b border-line last:border-0", !read && "bg-blue-tint/55")}>
      <button type="button" onClick={open} className="flex min-w-0 flex-1 items-start gap-3.5 px-4 py-4 text-left hover:bg-page/60 sm:px-5">
        <span className="relative">
          {actor ? <Avatar person={actor} /> : <span className="flex size-10 items-center justify-center rounded-[13px] bg-yellow-tint text-brown"><Icon aria-hidden className="size-5" /></span>}
          {actor && <span className="absolute -right-1.5 -bottom-1.5 flex size-5.5 items-center justify-center rounded-full bg-ink text-white ring-2 ring-white"><Icon aria-hidden className="size-3" /></span>}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block">{actor && <span className="font-semibold">{actor.name} </span>}<span className={actor ? undefined : "font-semibold"}>{notification.title}</span></span>
          {notification.body && <span className="mt-0.5 line-clamp-2 block text-[15px] text-muted">{notification.body}</span>}
          <span className="mt-1 block text-sm text-muted" title={dayAndTime(notification.createdAt, zone)}>{ago(notification.createdAt)}{notification.project && ` · ${notification.project.name}`}</span>
        </span>
      </button>
      {!read && (
        <button type="button" onClick={() => markRead.mutate(notification.id)} aria-label="Mark as read" title="Mark as read" className="m-2 flex size-11 shrink-0 items-center justify-center rounded-control hover:bg-white">
          <span className="size-3 rounded-full bg-blue" />
        </button>
      )}
    </li>
  );
}
