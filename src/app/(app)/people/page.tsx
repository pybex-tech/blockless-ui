import type { Metadata } from "next";
import { Only } from "@/components/shell/gates";
import { People } from "@/features/people/people";

export const metadata: Metadata = { title: "People" };

export default function Page() {
  return <Only roles={["MANAGER", "ADMIN"]}><People /></Only>;
}
