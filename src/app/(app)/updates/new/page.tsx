import type { Metadata } from "next";
import { NewUpdate } from "@/features/updates/new-update";

export const metadata: Metadata = { title: "Add update" };

export default function Page() {
  return <NewUpdate />;
}
