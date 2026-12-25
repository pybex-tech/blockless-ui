"use client";

import { useQuery } from "@tanstack/react-query";
import { api, type NotificationPreferences } from "@/lib/api";
import { useAction, useMe } from "@/lib/hooks";
import { managesPeople } from "@/lib/permissions";
import { TOPIC } from "@/lib/format";
import { PageHeader } from "@/components/bits";
import { Failed, Loading } from "@/components/ui/states";
import { SwitchRow } from "@/components/ui/switch";

export function NotificationSettings() {
  const me = useMe();
  const saved = useQuery({ queryKey: ["notifications", "preferences"], queryFn: () => api.notifications.preferences() });
  const save = useAction((next: NotificationPreferences) => api.notifications.setPreferences(next));
  if (saved.isPending) return <Loading rows={2} />;
  if (!saved.data) return <Failed error={saved.error} onRetry={saved.refetch} />;
  const now = save.isPending ? save.variables : saved.data;
  const about: Record<keyof NotificationPreferences, string> = {
    tasks: "Someone gives you a task or changes its due date",
    updates: managesPeople(me.role) ? "Someone in your team is blocked" : "Someone on your task is blocked",
    comments: "Someone comments on a task you're part of",
    reminders: "You haven't posted today's update yet",
    teams: me.workEmail ? "Also send these to me in Microsoft Teams, once your organisation has connected it" : "Needs a work e-mail. Ask an admin to add yours.",
  };
  const row = (topic: keyof NotificationPreferences, disabled = false) =>
    <SwitchRow key={topic} label={TOPIC[topic]} about={about[topic]} checked={now[topic] && !disabled} disabled={disabled} onChange={(on) => save.mutate({ ...now, [topic]: on })} />;
  return (
    <div className="flex max-w-3xl flex-col gap-5 [&>header]:mb-1">
      <PageHeader title="Notification settings" about="Choose what your phone tells you about. Everything still shows up on the Notifications page." />
      <div className="card divide-y divide-line px-5 py-1.5">{(["tasks", "updates", "comments", "reminders"] as const).map((topic) => row(topic))}</div>
      <div className="card px-5 py-1.5">{row("teams", !me.workEmail)}</div>
    </div>
  );
}
