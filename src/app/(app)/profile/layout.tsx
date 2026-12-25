import { SubNav } from "@/components/shell/sub-nav";

export default function ProfileLayout({ children }: LayoutProps<"/profile">) {
  return (
    <>
      <SubNav label="Profile" items={[{ href: "/profile", label: "Profile and location" }, { href: "/profile/notifications", label: "Notifications" }, { href: "/profile/devices", label: "Signed-in devices" }]} />
      {children}
    </>
  );
}
