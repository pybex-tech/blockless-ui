import type { Metadata } from "next";
import { Only } from "@/components/shell/gates";
import { PersonPage } from "@/features/people/person-page";

export const metadata: Metadata = { title: "Person" };

export default function Page({ params }: PageProps<"/people/[personId]">) {
  return <Only roles={["MANAGER", "ADMIN"]}><PersonPage params={params} /></Only>;
}
