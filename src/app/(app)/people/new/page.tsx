import type { Metadata } from "next";
import { Only } from "@/components/shell/gates";
import { AddPerson } from "@/features/people/add-person";

export const metadata: Metadata = { title: "Add person" };

export default function Page() {
  return <Only roles={["MANAGER", "ADMIN"]}><AddPerson /></Only>;
}
