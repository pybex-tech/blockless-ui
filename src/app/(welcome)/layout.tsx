import { Suspense } from "react";
import { BrowserOnly } from "@/components/shell/browser-only";

export default function WelcomeLayout({ children }: LayoutProps<"/">) {
  return <Suspense><BrowserOnly>{children}</BrowserOnly></Suspense>;
}
