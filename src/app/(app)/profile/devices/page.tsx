import type { Metadata } from "next";
import { Devices } from "@/features/profile/devices";

export const metadata: Metadata = { title: "Signed-in devices" };

export default function Page() {
  return <Devices />;
}
