import {
  Bell, Building2, CalendarCheck, ClipboardList, FolderPlus, FolderKanban, LayoutDashboard, ListPlus, Map as MapIcon,
  MessageSquareText, SquarePen, UserPlus, UserRound, Users, type LucideIcon,
} from "lucide-react";
import type { Route } from "next";
import type { Role } from "@/lib/api";
import type { MenuItem } from "../ui/menu";

export type NavItem = { href: Route; label: string; icon: LucideIcon; roles: Role[]; short?: string };

const EVERYONE: Role[] = ["EMPLOYEE", "MANAGER", "ADMIN"];
const LEADS: Role[] = ["MANAGER", "ADMIN"];

export const NAV: NavItem[] = [
  { href: "/today", label: "Team today", short: "Team", icon: LayoutDashboard, roles: LEADS },
  { href: "/updates", label: "Daily updates", short: "Updates", icon: MessageSquareText, roles: LEADS },
  { href: "/map", label: "Team map", short: "Map", icon: MapIcon, roles: LEADS },
  { href: "/tasks", label: "My tasks", short: "Tasks", icon: ClipboardList, roles: EVERYONE },
  { href: "/my-updates", label: "My updates", icon: CalendarCheck, roles: EVERYONE },
  { href: "/projects", label: "Projects", icon: FolderKanban, roles: EVERYONE },
  { href: "/people", label: "People", icon: Users, roles: LEADS },
  { href: "/notifications", label: "Notifications", short: "Alerts", icon: Bell, roles: EVERYONE },
  { href: "/organisation", label: "Organisation", icon: Building2, roles: ["ADMIN"] },
];
export const PROFILE: NavItem = { href: "/profile", label: "Profile", icon: UserRound, roles: EVERYONE };

/** The four tabs around the + button on phones. The rest is in the menu at the top. */
export const TABS: Record<"employee" | "lead", Route[]> = {
  employee: ["/tasks", "/projects", "/notifications", "/profile"],
  lead: ["/today", "/updates", "/map", "/notifications"],
};

export const homeOf = (role: Role): Route => (role === "EMPLOYEE" ? "/tasks" : "/today");

export function createItems(role: Role): MenuItem[] {
  const items: MenuItem[] = [
    { label: "Add today's update", icon: SquarePen, href: "/updates/new" },
    { label: "New task", icon: ListPlus, href: "/tasks/new" },
  ];
  return role === "EMPLOYEE" ? items : [
    ...items,
    { label: "New project", icon: FolderPlus, href: "/projects/new" },
    { label: "Add person", icon: UserPlus, href: "/people/new" },
  ];
}
