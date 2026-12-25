import type { Metadata } from "next";
import { MicrosoftSignInStandIn } from "@/features/demo/microsoft-sign-in";

export const metadata: Metadata = { title: "Demo" };

export default function Page() {
  return <MicrosoftSignInStandIn />;
}
