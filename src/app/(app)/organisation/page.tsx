import type { Metadata } from "next";
import { Only } from "@/components/shell/gates";
import { WorkHours } from "@/features/organisation/work-hours";

export const metadata: Metadata = { title: "Organisation" };

export default function Page() {
  return <Only roles={["ADMIN"]}><WorkHours /></Only>;
}
