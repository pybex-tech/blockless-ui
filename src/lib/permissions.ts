import type { Person, Project, Role, Task } from "./api/types";

/**
 * What to show to whom. These copy the rules in the backend's Permissions.java, which has the last word: hiding a
 * button here protects nothing.
 */
type Me = Pick<Person, "id" | "role">;

export const isAdmin = (me: Me) => me.role === "ADMIN";
export const managesPeople = (role: Role) => role === "MANAGER" || role === "ADMIN";

export const canSeeTeam = (me: Me) => managesPeople(me.role);
export const canSeePerson = (me: Me, personId: string, theirManagerId?: string | null) =>
  isAdmin(me) || me.id === personId || (me.role === "MANAGER" && theirManagerId === me.id);
export const canChangePeople = isAdmin;
export const canChangeOrganisation = isAdmin;

export const canCreateProjects = (me: Me) => managesPeople(me.role);
export const canEditProject = (me: Me, project: Pick<Project, "manager">) =>
  isAdmin(me) || (me.role === "MANAGER" && project.manager.id === me.id);

export const canEditTask = (me: Me, task: Pick<Task, "creator">) => managesPeople(me.role) || task.creator.id === me.id;
export const canPostUpdate = (me: Me, task: Pick<Task, "assignee">) => task.assignee.id === me.id;
export const canDeleteComment = (me: Me, authorId: string) => isAdmin(me) || me.id === authorId;
