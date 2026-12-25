import type { Metadata } from "next";
import { NotificationSettings } from "@/features/profile/notification-settings";

export const metadata: Metadata = { title: "Notification settings" };

export default function Page() {
  return <NotificationSettings />;
}
