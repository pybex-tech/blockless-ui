"use client";

import { useMe, useOrganisation } from "@/lib/hooks";
import { canChangeOrganisation } from "@/lib/permissions";
import { PageHeader } from "@/components/bits";
import { SubNav } from "@/components/shell/sub-nav";

export function OrganisationHeader() {
  const me = useMe();
  const organisation = useOrganisation();
  if (!canChangeOrganisation(me)) return <PageHeader title="Holidays" about={organisation.name} />;
  return (
    <>
      <PageHeader title={organisation.name} />
      <SubNav label="Organisation" items={[{ href: "/organisation", label: "Work hours" }, { href: "/organisation/holidays", label: "Holidays" }, { href: "/organisation/microsoft-365", label: "Microsoft 365" }]} />
    </>
  );
}
