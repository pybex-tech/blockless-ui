"use client";

import { useRouter } from "next/navigation";
import { use, useEffect, type ReactNode } from "react";
import { browser } from "react-dom";
import { Lock } from "lucide-react";
import type { Role } from "@/lib/api";
import { useMe } from "@/lib/hooks";
import { getSignedInId } from "@/lib/session";
import { DemoPanel } from "@/features/demo/demo-panel";
import { ButtonLink } from "../ui/button";
import { Empty } from "../ui/states";
import { AppShell, ShellSkeleton } from "./app-shell";
import { homeOf } from "./nav";

/** Who is signed in is only known in the browser, so the server sends the empty frame and this fills it in. */
export function SignedIn({ children }: { children: ReactNode }) {
  use(browser("The session is kept in the browser."));
  const router = useRouter();
  const signedIn = getSignedInId() !== null;
  useEffect(() => {
    if (!signedIn) router.replace("/sign-in");
  }, [signedIn, router]);
  return signedIn ? <><AppShell>{children}</AppShell><DemoPanel /></> : <ShellSkeleton />;
}

/** Explains itself when someone opens a page that isn't for them. The backend refuses the data as well. */
export function Only({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const me = useMe();
  if (roles.includes(me.role)) return children;
  return (
    <Empty wholePage icon={Lock} title="You can't open this" action={<ButtonLink href={homeOf(me.role)}>Go to your start page</ButtonLink>}>
      {roles.includes("MANAGER") ? "Only managers and admins can see this page." : "Only admins can see this page."}
    </Empty>
  );
}

export function GoHome() {
  const me = useMe();
  const router = useRouter();
  useEffect(() => router.replace(homeOf(me.role)), [me.role, router]);
  return null;
}
