import type { Metadata } from "next";
import { MyUpdates } from "@/features/updates/my-updates";

export const metadata: Metadata = { title: "My updates" };

export default function Page() {
  return <MyUpdates />;
}
