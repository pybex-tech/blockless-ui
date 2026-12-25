import type { Metadata } from "next";
import { LocationConsent } from "@/features/sign-in/location-consent";

export const metadata: Metadata = { title: "Share your location" };

export default function Page() {
  return <LocationConsent />;
}
