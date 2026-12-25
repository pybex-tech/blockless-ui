"use client";

import { useSearchParams } from "next/navigation";
import { loadPage } from "@/lib/session";
import { Button } from "@/components/ui/button";

/** Stands in for Microsoft's own pages, which open here once the real backend is wired in. */
export function MicrosoftSignInStandIn() {
  const state = useSearchParams().get("state") ?? "";
  const back = (query: string) => loadPage(`/organisation/microsoft-365/return?${query}&state=${encodeURIComponent(state)}`);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6">
      <h1 className="text-2xl">Demo stand-in for Microsoft&apos;s page</h1>
      <p className="text-muted">With the real backend, Microsoft&apos;s own sign-in opens here. Choose what happens there.</p>
      <Button onClick={() => back("code=demo")}>An administrator accepts</Button>
      <Button look="secondary" onClick={() => back("code=not-an-admin")}>Someone who isn&apos;t an administrator signs in</Button>
      <Button look="secondary" onClick={() => back("error=MICROSOFT_DECLINED")}>They decline</Button>
    </main>
  );
}
