import { Suspense } from "react";
import { ShellSkeleton } from "@/components/shell/app-shell";
import { SignedIn } from "@/components/shell/gates";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return <Suspense fallback={<ShellSkeleton />}><SignedIn>{children}</SignedIn></Suspense>;
}
