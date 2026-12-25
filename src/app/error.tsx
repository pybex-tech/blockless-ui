"use client";

import { CloudOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/states";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <main className="mx-auto max-w-lg px-5 py-24"><Empty wholePage icon={CloudOff} title="This page stopped working" action={<Button onClick={reset}>Try again</Button>}>What you saved is safe.</Empty></main>;
}
