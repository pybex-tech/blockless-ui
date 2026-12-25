import type { Metadata } from "next";
import { Holidays } from "@/features/organisation/holidays";

export const metadata: Metadata = { title: "Holidays" };

export default function Page() {
  return <Holidays />;
}
