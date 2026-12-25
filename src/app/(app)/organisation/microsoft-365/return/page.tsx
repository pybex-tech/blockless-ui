import type { Metadata } from "next";
import { Only } from "@/components/shell/gates";
import { MicrosoftReturn } from "@/features/organisation/microsoft";

export const metadata: Metadata = { title: "Microsoft 365" };

export default function Page() {
  return <Only roles={["ADMIN"]}><MicrosoftReturn /></Only>;
}
