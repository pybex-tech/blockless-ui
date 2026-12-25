"use client";

import { Compass } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Empty } from "@/components/ui/states";

export default function NotFound() {
  return <Empty wholePage icon={Compass} title="There is no page here" action={<ButtonLink href="/">Go to your start page</ButtonLink>} />;
}
