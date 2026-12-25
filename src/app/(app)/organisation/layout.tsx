import { OrganisationHeader } from "@/features/organisation/header";

export default function OrganisationLayout({ children }: LayoutProps<"/organisation">) {
  return <><OrganisationHeader />{children}</>;
}
