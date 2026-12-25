import type { Metadata } from "next";
import { Only } from "@/components/shell/gates";
import { TeamToday } from "@/features/team/team-today";

export const metadata: Metadata = { title: "Team today" };

export default function Page() {
  return <Only roles={["MANAGER", "ADMIN"]}><TeamToday /></Only>;
}
