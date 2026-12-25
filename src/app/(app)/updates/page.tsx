import type { Metadata } from "next";
import { Only } from "@/components/shell/gates";
import { Feed } from "@/features/updates/feed";

export const metadata: Metadata = { title: "Daily updates" };

export default function Page() {
  return <Only roles={["MANAGER", "ADMIN"]}><Feed /></Only>;
}
