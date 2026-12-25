import type { Metadata } from "next";
import { Only } from "@/components/shell/gates";
import { NewProject } from "@/features/projects/new-project";

export const metadata: Metadata = { title: "New project" };

export default function Page() {
  return <Only roles={["MANAGER", "ADMIN"]}><NewProject /></Only>;
}
