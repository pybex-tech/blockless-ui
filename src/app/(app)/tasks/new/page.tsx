import type { Metadata } from "next";
import { NewTask } from "@/features/tasks/new-task";

export const metadata: Metadata = { title: "New task" };

export default function Page() {
  return <NewTask />;
}
