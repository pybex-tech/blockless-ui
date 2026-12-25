import type { Metadata } from "next";
import { Only } from "@/components/shell/gates";
import { TeamMap } from "@/features/team/team-map";

export const metadata: Metadata = { title: "Team map" };

export default function Page() {
  return <Only roles={["MANAGER", "ADMIN"]}><TeamMap /></Only>;
}
