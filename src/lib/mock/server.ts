import { ApiError, type Api } from "../api/client";
import type * as T from "../api/types";
import { now } from "../clock";
import { dayIn, dayOfWeek, instantAt } from "../dates";
import { canDeleteComment, canEditTask, canSeePerson, isAdmin, managesPeople } from "../permissions";
import { db, save, type EntryRow, type FileRow, type PersonRow, type ProjectRow, type SharingRow, type TaskRow } from "./db";

/**
 * A stand-in for the backend that runs in the browser. It follows the backend's rules, codes and messages, so the
 * screens behave as they will with the real one. Nothing here leaves the browser.
 */

const OPEN: T.TaskStatus[] = ["PENDING", "ON_TRACK", "BLOCKED"];
const FILE_TYPES = ["image/jpeg", "image/png", "image/heic", "application/pdf"];
const MAX_BYTES = 10 * 1024 * 1024;
const SCAN_MILLISECONDS = 1800;
/** The code every demo sign-in accepts. */
export const DEMO_CODE = "123456";

/** Files picked in this tab. They can't be kept over a reload, so a drawing stands in for them after that. */
const picked = new Map<string, string>();
const answered = new Map<string, unknown>();

// Errors

const fail = (status: number, code: string, title: string, errors?: T.Problem["errors"]): never => {
  throw new ApiError({ status, code, title, errors, traceId: crypto.randomUUID().replaceAll("-", "") });
};
const invalid = (code: string, title: string) => fail(400, code, title);
const invalidField = (field: string, message: string) => fail(400, "INVALID_INPUT", "Some fields are not valid", [{ field, message }]);
const notAllowed = (code: string, title: string) => fail(403, code, title);
const notFound = (what: string) => fail(404, "NOT_FOUND", `${what} not found`);
const conflict = (code: string, title: string) => fail(409, code, title);

// Plumbing

async function call<R>(work: () => R, options: { signedOut?: boolean; write?: boolean } = {}): Promise<R> {
  const { preview } = db();
  await new Promise((resolve) => setTimeout(resolve, preview.slow ? 2500 : 180 + Math.random() * 200));
  if (options.write && preview.failNext) {
    preview.failNext = false;
    save();
    fail(503, "TRY_AGAIN_LATER", "Try again in a minute");
  }
  if (!options.write && preview.failLoading) fail(503, "TRY_AGAIN_LATER", "Try again in a minute");
  if (!options.signedOut && !db().signedInAs) fail(401, "SIGN_IN_REQUIRED", "Sign in again");
  const result = work();
  if (options.write) save();
  return structuredClone(result);
}
const write = <R>(work: () => R) => call(work, { write: true });

/** A repeated request with the same key gets the first answer again. */
function once<R>(key: string, work: () => R): R {
  if (answered.has(key)) return answered.get(key) as R;
  const result = work();
  answered.set(key, result);
  return result;
}

function checkVersion(row: { version: number }, version: number) {
  const { preview } = db();
  if (preview.staleNext) {
    preview.staleNext = false;
    row.version += 1;
    save();
  }
  if (row.version !== version) fail(412, "STALE_VERSION", "Someone else changed this first. Reload and try again");
}

function page<R>(all: R[], request: T.PageRequest = {}): T.Page<R> {
  const from = Number(request.cursor ?? 0);
  const limit = request.limit ?? 20;
  return { items: all.slice(from, from + limit), nextCursor: from + limit < all.length ? String(from + limit) : null };
}

const id = () => crypto.randomUUID();
const stamp = () => now().toISOString();
const today = () => dayIn(db().organisation.timeZone);
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
const startsWith = (name: string, q?: string) =>
  !q?.trim() || name.toLowerCase().split(/\s+/).some((_, index, words) => words.slice(index).join(" ").startsWith(q.trim().toLowerCase()));

// Lookups

function me(): PersonRow {
  return db().people.find((person) => person.id === db().signedInAs && person.status !== "DEACTIVATED")
    ?? fail(401, "SIGN_IN_REQUIRED", "Sign in again");
}
const findPerson = (personId: string) => db().people.find((person) => person.id === personId) ?? notFound("Person");
const namedPerson = (personId: string): T.Named => ({ id: personId, name: findPerson(personId).name });

function visiblePerson(personId: string): PersonRow {
  const person = findPerson(personId);
  return canSeePerson(me(), person.id, person.managerId) ? person : notFound("Person");
}

/** The people this manager is responsible for. Admins get everyone but themselves. */
function team(projectId?: string): PersonRow[] {
  const members = projectId ? visibleProject(projectId).memberIds : null;
  return db().people.filter((person) => person.status !== "DEACTIVATED" && person.id !== me().id
    && (isAdmin(me()) || person.managerId === me().id) && (!members || members.includes(person.id)));
}

function canSeeProject(project: ProjectRow): boolean {
  if (isAdmin(me()) || project.managerId === me().id || project.memberIds.includes(me().id)) return true;
  return me().role === "MANAGER" && db().people.some((person) => person.managerId === me().id && project.memberIds.includes(person.id));
}
function visibleProject(projectId: string): ProjectRow {
  const project = db().projects.find((one) => one.id === projectId);
  return project && canSeeProject(project) ? project : notFound("Project");
}
function editableProject(projectId: string): ProjectRow {
  const project = visibleProject(projectId);
  if (!isAdmin(me()) && !(me().role === "MANAGER" && project.managerId === me().id)) {
    notAllowed("NOT_YOUR_PROJECT", "Only the project's manager or an admin can do this");
  }
  return project;
}
function requireActive(project: ProjectRow) {
  if (project.status !== "ACTIVE") conflict("PROJECT_ARCHIVED", "This project is archived");
}
const namedProject = (projectId: string): T.Named => ({ id: projectId, name: db().projects.find((one) => one.id === projectId)!.name });

function visibleTask(taskId: string): TaskRow {
  const task = db().tasks.find((one) => one.id === taskId);
  const project = task && db().projects.find((one) => one.id === task.projectId);
  return task && project && canSeeProject(project) ? task : notFound("Task");
}
function requireOnProject(project: ProjectRow, personId: string) {
  if (project.managerId !== personId && !project.memberIds.includes(personId)) {
    conflict("ASSIGNEE_NOT_ON_PROJECT", "This person is not on the project");
  }
}

// Views

const personView = (person: PersonRow): T.Person =>
  ({ ...person, managerName: person.managerId ? findPerson(person.managerId).name : null });

const personSummary = (person: PersonRow): T.PersonSummary => ({
  id: person.id, name: person.name, role: person.role, status: person.status, managerId: person.managerId,
  projectCount: db().projects.filter((project) => project.status === "ACTIVE"
    && (project.managerId === person.id || project.memberIds.includes(person.id))).length,
});

const projectView = (project: ProjectRow): T.Project => ({
  id: project.id, name: project.name, description: project.description, status: project.status,
  manager: namedPerson(project.managerId), memberCount: project.memberIds.length, version: project.version,
});

function projectSummary(project: ProjectRow): T.ProjectSummary {
  const open = db().tasks.filter((task) => task.projectId === project.id && OPEN.includes(task.status));
  const taskIds = new Set(db().tasks.filter((task) => task.projectId === project.id).map((task) => task.id));
  return {
    id: project.id, name: project.name, status: project.status, managerId: project.managerId, version: project.version,
    members: project.memberIds.map(findPerson).filter((person) => person.status !== "DEACTIVATED").map(({ id, name }) => ({ id, name })),
    openTasks: open.length, myOpenTasks: open.filter((task) => task.assigneeId === me().id).length,
    updatesToday: db().entries.filter((one) => one.kind === "UPDATE" && one.workDate === today() && taskIds.has(one.taskId)).length,
  };
}

const taskView = (task: TaskRow): T.Task => ({
  id: task.id, name: task.name, details: task.details, project: namedProject(task.projectId), assignee: namedPerson(task.assigneeId),
  creator: namedPerson(task.creatorId), status: task.status, dueDate: task.dueDate,
  commentCount: db().entries.filter((one) => one.kind === "COMMENT" && one.taskId === task.id).length,
  updatedToday: task.lastUpdateDate === today(), version: task.version,
});

function updateView(entry: EntryRow): T.Update {
  const task = db().tasks.find((one) => one.id === entry.taskId)!;
  return {
    id: entry.id, task: { id: task.id, name: task.name }, project: namedProject(task.projectId), person: namedPerson(entry.personId),
    status: entry.status!, note: entry.text, fileIds: entry.fileIds, workDate: entry.workDate, writtenAt: entry.at, postedAt: entry.at,
  };
}
function threadView(entry: EntryRow): T.ThreadEntry {
  const { id: personId, name, role } = findPerson(entry.personId);
  return { id: entry.id, kind: entry.kind, person: { id: personId, name, role }, status: entry.status, text: entry.text, fileIds: entry.fileIds, postedAt: entry.at };
}

function fileView(file: FileRow): T.FileInfo {
  if (file.stage === "SCANNING" && file.scannedAt && file.scannedAt <= stamp()) {
    file.stage = /virus/i.test(file.name) ? "REJECTED" : "READY";
    save();
  }
  return {
    id: file.id, name: file.name, contentType: file.contentType, sizeBytes: file.sizeBytes, status: file.stage,
    problem: file.stage === "REJECTED" ? "VIRUS_FOUND" : null,
  };
}
const findFile = (fileId: string) => db().files.find((file) => file.id === fileId) ?? notFound("File");

function claimFiles(fileIds: string[] = []) {
  const files = fileIds.map(findFile);
  if (files.some((file) => fileView(file).status !== "READY" || file.attached)) {
    conflict("FILE_NOT_READY", "One of these files hasn't finished uploading, or is already attached");
  }
  files.forEach((file) => { file.attached = true; });
}

// Alerts

function alert(topic: T.Topic, title: string, body: string, task: TaskRow | null, personIds: (string | null)[]) {
  const actor = { id: me().id, name: me().name };
  for (const personId of new Set(personIds)) {
    if (!personId || personId === actor.id) continue;
    db().notifications.unshift({
      id: id(), personId, topic, actor, title, body, createdAt: stamp(), read: false,
      task: task && { id: task.id, name: task.name }, project: task && namedProject(task.projectId),
    });
  }
}
function onTheTask(task: TaskRow): string[] {
  return [task.assigneeId, task.creatorId, ...db().entries.filter((one) => one.taskId === task.id).map((one) => one.personId)];
}

// Location

const at = (time: T.LocalTime) => instantAt(today(), time, db().organisation.timeZone);
function sharingUntil(personId: string): T.Instant | null {
  const { workingDays, workStartsAt, workEndsAt } = db().organisation;
  const off = !workingDays.includes(dayOfWeek(today())) || db().holidays.some((holiday) => holiday.date === today())
    || db().onLeave.some((leave) => leave.personId === personId && leave.date === today());
  return !off && now() >= at(workStartsAt) && now() < at(workEndsAt) ? at(workEndsAt).toISOString() : null;
}
function locationState(personId: string): T.LocationState {
  const sharing = db().sharing[personId];
  if (!sharing?.on) return "OFF";
  if (!sharingUntil(personId)) return "OUTSIDE_WORK_HOURS";
  return sharing.lat === null ? "NO_POSITION" : "SHARING";
}
function personLocation(person: PersonRow): T.PersonLocation {
  const sharing = db().sharing[person.id];
  const state = locationState(person.id);
  const shown = state === "SHARING" ? sharing : null;
  return {
    id: person.id, name: person.name, state, area: shown?.area ?? null, city: shown ? "Pune" : null, lat: shown?.lat ?? null,
    lng: shown?.lng ?? null, accuracyMetres: shown ? 18 : null, updatedAt: shown?.lastSentAt ?? null, changedAt: sharing?.changedAt ?? null,
  };
}
function myLocation(): T.MyLocation {
  const sharing = db().sharing[me().id];
  return {
    consent: sharing?.consent ?? null, consentTextVersion: sharing?.consentTextVersion ?? null, sharing: sharing?.on ?? false,
    state: locationState(me().id), sharingUntil: sharing?.on ? sharingUntil(me().id) : null, lastSentAt: sharing?.lastSentAt ?? null,
    manager: me().managerId ? namedPerson(me().managerId!) : null,
  };
}

// Calendar

function requireAdmin(title: string) {
  if (!isAdmin(me())) notAllowed("NOT_ALLOWED", title);
}
function microsoftStatus(): T.MicrosoftStatus {
  const { microsoft, people } = db();
  const connected = microsoft.connectedById !== null;
  const working = people.filter((person) => person.status !== "DEACTIVATED");
  const notFoundThere = connected ? working.filter((person) => person.id === "vikram" && person.workEmail) : [];
  const withEmail = working.filter((person) => person.workEmail);
  return {
    available: microsoft.available, connected, connectedBy: connected ? namedPerson(microsoft.connectedById!) : null,
    connectedAt: microsoft.connectedAt, lastSyncAt: connected ? new Date(now().getTime() - 4 * 60_000).toISOString() : null,
    problem: connected ? microsoft.problem : null, outlook: connected ? "WORKING" : null, shifts: connected ? "NOT_USED" : null,
    peopleFound: connected ? withEmail.length - notFoundThere.length : 0,
    peopleNotFound: notFoundThere.map(({ id, name }) => ({ id, name })),
    peopleWithoutWorkEmail: connected ? working.length - withEmail.length : 0, teamsAlerts: connected,
  };
}

// Rules for people

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
function requireManager(personId: string | null, role: T.Role, managerId: string | null | undefined) {
  if (!managerId) {
    if (role === "EMPLOYEE") invalid("MANAGER_REQUIRED", "Choose who this employee reports to");
    return;
  }
  const manager = db().people.find((person) => person.id === managerId);
  if (!manager || manager.status === "DEACTIVATED" || !managesPeople(manager.role) || managerId === personId) {
    conflict("NOT_A_MANAGER", "The person they report to must be another manager or admin");
  }
}
function requireFreeEmail(personId: string | null, email?: string | null) {
  if (!email) return;
  if (!EMAIL.test(email)) invalidField("workEmail", "must be an e-mail address");
  if (db().people.some((person) => person.id !== personId && person.workEmail === email.toLowerCase())) {
    conflict("WORK_EMAIL_IN_USE", "Someone else already has this work e-mail address");
  }
}
function requireManagesNothing(person: PersonRow) {
  if (db().projects.some((project) => project.managerId === person.id && project.status === "ACTIVE")) {
    conflict("HAS_PROJECTS", "Give their projects to another manager first");
  }
  if (db().people.some((one) => one.managerId === person.id && one.status !== "DEACTIVATED")) {
    conflict("HAS_TEAM", "Move their team to another manager first");
  }
}
function requireAnotherAdmin(person: PersonRow) {
  if (!db().people.some((one) => one.id !== person.id && one.role === "ADMIN" && one.status === "ACTIVE")) {
    conflict("LAST_ADMIN", "Make someone else an active admin first");
  }
}
function requireMayAddToProject(personId: string) {
  const person = findPerson(personId);
  if (!isAdmin(me()) && personId !== me().id && person.managerId !== me().id) {
    notAllowed("NOT_YOUR_TEAM", "You can only add people from your own team");
  }
}

const PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480"><rect width="640" height="480" fill="#FFE3D8"/><path d="M0 360 170 210l110 100 120-150 240 200v120H0z" fill="#FF6B3D"/><circle cx="500" cy="110" r="46" fill="#FFC93D"/><path d="M0 410h640v70H0z" fill="#1B1D2A"/></svg>';
const PDF = `%PDF-1.1
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 420 300]/Contents 4 0 R/Resources<</Font<</F 5 0 R>>>>>>endobj
4 0 obj<</Length 58>>stream
BT /F 18 Tf 40 220 Td (A demo file stands in for this PDF) Tj ET
endstream endobj
5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj
trailer<</Root 1 0 R>>`;

function standIn(contentType: string): string {
  const kind = contentType === "application/pdf" ? contentType : "image/svg+xml";
  if (!picked.has(kind)) picked.set(kind, URL.createObjectURL(new Blob([kind === "application/pdf" ? PDF : PICTURE], { type: kind })));
  return picked.get(kind)!;
}

export const mockApi: Api = {
  auth: {
    sendCode: (phone) => call(() => {
      if (!/^\+[1-9]\d{7,14}$/.test(phone)) invalidField("phone", "must look like +915550104821");
      // The answer is the same for unknown numbers, so nobody can find out who works here
      db().challenge = { id: id(), phone, wrong: 0 };
      return { challengeId: db().challenge!.id, expiresInSeconds: 300, resendAfterSeconds: 30 };
    }, { signedOut: true, write: true }),
    signIn: (challengeId, code) => call(() => {
      const { challenge, people } = db();
      const person = people.find((one) => one.phone === challenge?.phone && one.status !== "DEACTIVATED");
      if (!challenge || challenge.id !== challengeId || challenge.wrong >= 5 || code !== DEMO_CODE || !person) {
        if (challenge) challenge.wrong += 1;
        save();
        return fail(401, "WRONG_CODE", "This code is wrong or has expired");
      }
      person.status = "ACTIVE";
      db().challenge = null;
      return signInAs(person);
    }, { signedOut: true, write: true }),
    refresh: () => call(() => ({ accessToken: "demo", accessTokenExpiresInSeconds: 900, refreshToken: id() })),
    signOut: () => write(() => {
      db().sessions = db().sessions.filter((session) => !(session.personId === me().id && session.current));
      db().signedInAs = null;
    }),
    sessions: () => call(() => ({
      items: db().sessions.filter((session) => session.personId === me().id)
        .map((session) => ({ id: session.id, deviceName: session.deviceName, createdAt: session.createdAt,
          lastUsedAt: session.current ? stamp() : session.lastUsedAt, current: session.current }))
        .sort((a, b) => b.lastUsedAt.localeCompare(a.lastUsedAt)),
    })),
    endSession: (sessionId) => write(() => {
      if (!db().sessions.some((one) => one.id === sessionId && one.personId === me().id)) notFound("Session");
      db().sessions = db().sessions.filter((one) => one.id !== sessionId);
    }),
  },

  people: {
    list: (filter = {}) => call(() => {
      if (!managesPeople(me().role)) notAllowed("NOT_ALLOWED", "Only managers and admins can list people");
      const managerId = isAdmin(me()) ? filter.managerId : me().id;
      return page(db().people.filter((person) => person.status !== "DEACTIVATED" && (!managerId || person.managerId === managerId)
        && (!filter.role || person.role === filter.role) && startsWith(person.name, filter.q)).sort(byName).map(personSummary), filter);
    }),
    add: (person, key) => write(() => once(key, () => {
      if (!isAdmin(me()) && !(me().role === "MANAGER" && person.role === "EMPLOYEE" && person.managerId === me().id)) {
        notAllowed("CANNOT_ADD_PERSON", me().role === "MANAGER" ? "Managers can only add employees to their own team" : "Only managers and admins can add people");
      }
      if (!person.name.trim()) invalidField("name", "must not be blank");
      if (!/^\+[1-9]\d{7,14}$/.test(person.phone)) invalidField("phone", "must look like +915550107736");
      requireManager(null, person.role, person.managerId);
      if (db().people.some((one) => one.phone === person.phone)) conflict("PHONE_IN_USE", "This phone number is already in use");
      requireFreeEmail(null, person.workEmail);
      const row: PersonRow = {
        id: id(), name: person.name.trim(), phone: person.phone, role: person.role, managerId: person.managerId ?? null,
        workEmail: person.workEmail?.toLowerCase() || null, status: "INVITED", version: 1,
      };
      const projects = (person.projectIds ?? []).map(editableProject);
      projects.forEach(requireActive);
      projects.forEach((project) => project.memberIds.push(row.id));
      db().people.push(row);
      return { id: row.id, status: row.status, version: row.version };
    })),
    me: () => call(() => personView(me())),
    get: (personId) => call(() => personView(visiblePerson(personId))),
    change: (personId, version, change) => write(() => {
      requireAdmin("Only admins can change people");
      const person = findPerson(personId);
      checkVersion(person, version);
      if (person.status === "DEACTIVATED") conflict("DEACTIVATED", "This person has been deactivated");
      const role = change.role ?? person.role;
      const managerId = change.managerId ?? person.managerId;
      requireManager(personId, role, managerId);
      if (person.role === "ADMIN" && role !== "ADMIN") requireAnotherAdmin(person);
      if (managesPeople(person.role) && role === "EMPLOYEE") requireManagesNothing(person);
      if (change.workEmail) requireFreeEmail(personId, change.workEmail);
      Object.assign(person, {
        name: change.name?.trim() ?? person.name, role, managerId, version: person.version + 1,
        workEmail: change.workEmail === undefined ? person.workEmail : change.workEmail.trim().toLowerCase() || null,
      });
      return personView(person);
    }),
    inviteAgain: (personId) => write(() => {
      if (visiblePerson(personId).status !== "INVITED") conflict("ALREADY_JOINED", "This person has already joined or left");
    }),
    deactivate: (personId) => write(() => {
      requireAdmin("Only admins can deactivate people");
      const person = findPerson(personId);
      if (person.status === "DEACTIVATED") return;
      if (person.role === "ADMIN") requireAnotherAdmin(person);
      requireManagesNothing(person);
      person.status = "DEACTIVATED";
      person.version += 1;
      if (db().sharing[personId]) db().sharing[personId].on = false;
    }),
  },

  organisation: {
    get: () => call(() => db().organisation),
    change: (version, change) => write(() => {
      requireAdmin("Only admins can change these settings");
      const { organisation } = db();
      checkVersion(organisation, version);
      const next = { ...organisation, ...change };
      if (!next.workingDays.length) invalid("NO_WORKING_DAYS", "Choose at least one working day");
      if (next.workStartsAt.slice(0, 5) >= next.workEndsAt.slice(0, 5)) invalid("WORK_HOURS", "Work must start before it ends");
      return Object.assign(organisation, next, { version: organisation.version + 1 });
    }),
  },

  projects: {
    list: (filter = {}) => call(() => page(db().projects
      .filter((project) => canSeeProject(project) && project.status === (filter.status ?? "ACTIVE") && startsWith(project.name, filter.q))
      .sort(byName).map(projectSummary), filter)),
    create: (project, key) => write(() => once(key, () => {
      if (!isAdmin(me()) && !(me().role === "MANAGER" && project.managerId === me().id)) {
        notAllowed("CANNOT_CREATE_PROJECT", me().role === "MANAGER" ? "Managers can only create projects they manage" : "Only managers and admins can create projects");
      }
      if (!project.name.trim()) invalidField("name", "must not be blank");
      if (!managesPeople(findPerson(project.managerId).role)) conflict("NOT_A_MANAGER", "A project's manager must be a manager or an admin");
      const memberIds = [...new Set(project.memberIds ?? [])];
      memberIds.forEach(requireMayAddToProject);
      const row: ProjectRow = {
        id: id(), name: project.name.trim(), description: project.description?.trim() || null, status: "ACTIVE",
        managerId: project.managerId, memberIds, version: 1,
      };
      db().projects.push(row);
      return { id: row.id, version: row.version };
    })),
    get: (projectId) => call(() => projectView(visibleProject(projectId))),
    change: (projectId, version, change) => write(() => {
      const project = editableProject(projectId);
      checkVersion(project, version);
      if (change.managerId && change.managerId !== project.managerId) {
        requireAdmin("Only admins can change a project's manager");
        if (!managesPeople(findPerson(change.managerId).role)) conflict("NOT_A_MANAGER", "A project's manager must be a manager or an admin");
      }
      Object.assign(project, {
        name: change.name?.trim() ?? project.name, description: change.description ?? project.description,
        managerId: change.managerId ?? project.managerId, status: change.status ?? project.status, version: project.version + 1,
      });
      return projectView(project);
    }),
    members: (projectId) => call(() => {
      const project = visibleProject(projectId);
      return {
        items: [...new Set([project.managerId, ...project.memberIds])].map(findPerson).filter((person) => person.status !== "DEACTIVATED")
          .map((person) => ({ id: person.id, name: person.name, role: person.role, projectManager: person.id === project.managerId })),
      };
    }),
    addMember: (projectId, personId) => write(() => {
      const project = editableProject(projectId);
      requireActive(project);
      requireMayAddToProject(personId);
      if (!project.memberIds.includes(personId)) {
        project.memberIds.push(personId);
        project.version += 1;
      }
    }),
    removeMember: (projectId, personId) => write(() => {
      const project = editableProject(projectId);
      if (!project.memberIds.includes(personId)) return;
      if (personId !== project.managerId && db().tasks.some((task) => task.projectId === projectId && task.assigneeId === personId && OPEN.includes(task.status))) {
        conflict("HAS_OPEN_TASKS", "Give their open tasks to someone else first");
      }
      project.memberIds = project.memberIds.filter((one) => one !== personId);
      project.version += 1;
    }),
  },

  tasks: {
    list: (filter = {}) => call(() => {
      const assigneeId = filter.assigneeId === "me" ? me().id : filter.assigneeId;
      const found = db().tasks.filter((task) => canSeeProject(db().projects.find((project) => project.id === task.projectId)!)
        && (!filter.projectId || task.projectId === filter.projectId) && (!assigneeId || task.assigneeId === assigneeId)
        && (!filter.dueBefore || task.dueDate < filter.dueBefore)
        && (filter.status ? task.status === filter.status
          : OPEN.includes(task.status) || (task.status === "COMPLETED" && task.lastUpdateDate === today())))
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.id.localeCompare(b.id));
      const needUpdateToday = found.filter((task) => OPEN.includes(task.status) && task.lastUpdateDate !== today()).length;
      return { ...page(found.map(taskView), filter), summary: { total: found.length, needUpdateToday } };
    }),
    create: (task, key) => write(() => once(key, () => {
      const project = visibleProject(task.projectId);
      requireActive(project);
      if (!task.name.trim()) invalidField("name", "must not be blank");
      requireOnProject(project, task.assigneeId);
      if (task.dueDate < today()) invalid("DUE_DATE_PAST", "The due date has already passed");
      const row: TaskRow = {
        id: id(), name: task.name.trim(), details: task.details?.trim() || null, projectId: project.id, assigneeId: task.assigneeId,
        creatorId: me().id, status: "PENDING", dueDate: task.dueDate, lastUpdateDate: null, version: 1,
      };
      db().tasks.push(row);
      alert("TASKS", "gave you a task", row.name, row, [row.assigneeId]);
      return taskView(row);
    })),
    get: (taskId) => call(() => taskView(visibleTask(taskId))),
    change: (taskId, version, change) => write(() => {
      const task = visibleTask(taskId);
      if (!canEditTask(me(), { creator: namedPerson(task.creatorId) })) {
        notAllowed("NOT_YOUR_TASK", "Only the person who created this task, a manager or an admin can change it");
      }
      checkVersion(task, version);
      if (task.status === "CANCELLED") conflict("TASK_CLOSED", "This task was cancelled");
      const newDate = change.dueDate !== undefined && change.dueDate !== task.dueDate;
      if (newDate && change.dueDate! < today()) invalid("DUE_DATE_PAST", "The due date has already passed");
      Object.assign(task, {
        name: change.name?.trim() ?? task.name, details: change.details ?? task.details, dueDate: change.dueDate ?? task.dueDate, version: task.version + 1,
      });
      if (newDate) alert("TASKS", "changed a due date", `${task.name} is now due ${task.dueDate}`, task, [task.assigneeId]);
      return taskView(task);
    }),
    reassign: (taskId, version, assigneeId) => write(() => {
      const task = visibleTask(taskId);
      const project = visibleProject(task.projectId);
      requireActive(project);
      checkVersion(task, version);
      if (!OPEN.includes(task.status)) conflict("TASK_CLOSED", "Finished and cancelled tasks cannot be reassigned");
      requireOnProject(project, assigneeId);
      if (task.assigneeId !== assigneeId) {
        const before = task.assigneeId;
        task.assigneeId = assigneeId;
        task.version += 1;
        alert("TASKS", "gave you a task", task.name, task, [assigneeId]);
        alert("TASKS", `gave your task to ${findPerson(assigneeId).name}`, task.name, task, [before]);
      }
      return taskView(task);
    }),
    cancel: (taskId) => write(() => {
      const task = visibleTask(taskId);
      if (!canEditTask(me(), { creator: namedPerson(task.creatorId) })) {
        notAllowed("NOT_YOUR_TASK", "Only the person who created this task, a manager or an admin can change it");
      }
      task.status = "CANCELLED";
      task.version += 1;
    }),
  },

  updates: {
    list: (filter = {}) => call(() => {
      const personId = filter.personId === "me" ? me().id : filter.personId;
      let people: string[] | null;
      if (personId === me().id) people = [me().id];
      else if (!managesPeople(me().role)) return notAllowed("NOT_ALLOWED", "You can only list your own updates. Use personId=me");
      else if (isAdmin(me())) people = personId ? [personId] : null;
      else {
        const mine = team().map((person) => person.id);
        if (personId && !mine.includes(personId)) notAllowed("NOT_YOUR_TEAM", "You can only see your own team's updates");
        people = personId ? [personId] : mine;
      }
      const from = filter.date ?? filter.from;
      const to = filter.date ?? filter.to;
      return page(db().entries.filter((entry) => entry.kind === "UPDATE" && (!people || people.includes(entry.personId))
        && (!filter.projectId || db().tasks.find((task) => task.id === entry.taskId)?.projectId === filter.projectId)
        && (!filter.status || entry.status === filter.status) && (!from || entry.workDate >= from) && (!to || entry.workDate <= to))
        .sort((a, b) => b.at.localeCompare(a.at)).map(updateView), filter);
    }),
    post: (update, key) => write(() => once(key, () => {
      const task = visibleTask(update.taskId);
      requireActive(visibleProject(task.projectId));
      if (task.assigneeId !== me().id) notAllowed("NOT_YOUR_TASK", "Only the person this task is assigned to can post updates on it");
      if (task.status === "CANCELLED") conflict("TASK_CLOSED", "This task was cancelled");
      const text = update.note?.trim() || null;
      if (update.status === "BLOCKED" && !text) invalid("NOTE_REQUIRED", "Say what is blocking this task");
      claimFiles(update.fileIds);
      const entry: EntryRow = {
        id: id(), kind: "UPDATE", taskId: task.id, personId: me().id, status: update.status, text,
        fileIds: update.fileIds ?? [], workDate: today(), at: stamp(),
      };
      db().entries.push(entry);
      Object.assign(task, { status: update.status, lastUpdateDate: today(), version: task.version + 1 });
      const title = update.status === "BLOCKED" ? "is blocked" : update.status === "COMPLETED" ? "finished a task" : "posted an update";
      alert("UPDATES", title, text ? `${task.name}: ${text}` : task.name, task,
        [me().managerId, visibleProject(task.projectId).managerId, ...onTheTask(task)]);
      return updateView(entry);
    })),
    get: (updateId) => call(() => {
      const entry = db().entries.find((one) => one.id === updateId && one.kind === "UPDATE") ?? notFound("Update");
      if (entry.personId !== me().id) visibleTask(entry.taskId);
      return updateView(entry);
    }),
    thread: (taskId) => call(() => {
      visibleTask(taskId);
      return { items: db().entries.filter((entry) => entry.taskId === taskId).sort((a, b) => a.at.localeCompare(b.at)).map(threadView), nextCursor: null };
    }),
    comment: (taskId, comment, key) => write(() => once(key, () => {
      const task = visibleTask(taskId);
      requireActive(visibleProject(task.projectId));
      const text = comment.text?.trim() || null;
      if (!text && !comment.fileIds?.length) invalid("COMMENT_EMPTY", "Write something or attach a file");
      claimFiles(comment.fileIds);
      const entry: EntryRow = {
        id: id(), kind: "COMMENT", taskId, personId: me().id, status: null, text, fileIds: comment.fileIds ?? [], workDate: today(), at: stamp(),
      };
      const others = onTheTask(task).filter((personId) => personId !== task.assigneeId);
      db().entries.push(entry);
      alert("COMMENTS", "commented on your task", text ?? "Sent a file", task, [task.assigneeId]);
      alert("COMMENTS", `commented on ${task.name}`, text ?? "Sent a file", task, others);
      return threadView(entry);
    })),
    deleteComment: (taskId, commentId) => write(() => {
      visibleTask(taskId);
      const entry = db().entries.find((one) => one.id === commentId && one.kind === "COMMENT") ?? notFound("Comment");
      if (!canDeleteComment(me(), entry.personId)) notAllowed("NOT_YOUR_COMMENT", "Only the person who wrote this comment or an admin can delete it");
      db().entries = db().entries.filter((one) => one !== entry);
    }),
  },

  files: {
    start: (file) => write(() => {
      requireActive(visibleProject(file.projectId));
      if (!FILE_TYPES.includes(file.contentType)) invalid("FILE_TYPE_NOT_SUPPORTED", "Only JPEG, PNG, HEIC and PDF files can be attached");
      if (file.sizeBytes > MAX_BYTES) invalidField("sizeBytes", "must be at most 10 MB");
      const row: FileRow = { id: id(), name: file.name, contentType: file.contentType, sizeBytes: file.sizeBytes, stage: "WAITING", scannedAt: null, attached: false };
      db().files.push(row);
      return { id: row.id, uploadUrl: "", uploadHeaders: {}, expiresInSeconds: 900 };
    }),
    send: (upload, file) => call(() => {
      if (file.type !== "application/pdf" && file.type !== "image/heic") picked.set(upload.id, URL.createObjectURL(file));
    }),
    complete: (fileId) => write(() => {
      const file = findFile(fileId);
      file.stage = "SCANNING";
      file.scannedAt = new Date(now().getTime() + SCAN_MILLISECONDS).toISOString();
      return fileView(file);
    }),
    get: (fileId) => call(() => fileView(findFile(fileId))),
    link: (fileId) => call(() => {
      const file = fileView(findFile(fileId));
      if (file.status !== "READY") conflict("FILE_NOT_READY", "This file hasn't passed its checks");
      return { url: picked.get(fileId) ?? standIn(file.contentType), expiresInSeconds: 300 };
    }),
    remove: (fileId) => write(() => {
      if (findFile(fileId).attached) conflict("FILE_ATTACHED", "This file is already part of an update or comment");
      db().files = db().files.filter((file) => file.id !== fileId);
    }),
  },

  notifications: {
    list: (request = {}) => call(() => {
      const mine = db().notifications.filter((one) => one.personId === me().id);
      return {
        ...page(mine.map((row): T.Notification => {
          const { personId, ...view } = row;
          void personId;
          return view;
        }), request),
        unreadCount: mine.filter((one) => !one.read).length,
      };
    }),
    markRead: (notificationId) => write(() => {
      const found = db().notifications.find((one) => one.id === notificationId && one.personId === me().id) ?? notFound("Notification");
      found.read = true;
    }),
    markAllRead: () => write(() => {
      db().notifications.filter((one) => one.personId === me().id).forEach((one) => { one.read = true; });
    }),
    preferences: () => call(() => db().preferences[me().id] ?? { tasks: true, updates: true, comments: true, reminders: true, teams: true }),
    setPreferences: (preferences) => write(() => (db().preferences[me().id] = preferences)),
    remind: (personIds) => write(() => {
      const mine = team();
      if (personIds.some((personId) => !mine.some((person) => person.id === personId))) {
        notAllowed("NOT_YOUR_TEAM", "You can only remind people in your own team");
      }
      const anHourAgo = new Date(now().getTime() - 3_600_000).toISOString();
      const due = personIds.filter((personId) => !(db().remindedAt[personId] > anHourAgo)
        && !db().onLeave.some((leave) => leave.personId === personId && leave.date === today()));
      for (const personId of due) {
        const waiting = db().tasks.filter((task) => task.assigneeId === personId && OPEN.includes(task.status) && task.lastUpdateDate !== today()).length;
        alert("REMINDERS", "reminded you to post today's update", `${waiting} ${waiting === 1 ? "task is" : "tasks are"} waiting for an update.`, null, [personId]);
        db().remindedAt[personId] = stamp();
      }
      return { sent: due.length, skipped: personIds.length - due.length };
    }),
  },

  dashboard: {
    teamToday: (projectId) => call(() => {
      if (!managesPeople(me().role)) notAllowed("NOT_ALLOWED", "Only managers and admins can see the team's day");
      const people = team(projectId);
      const tasks = db().tasks.filter((task) => (!projectId || task.projectId === projectId)
        && db().projects.find((project) => project.id === task.projectId)?.status === "ACTIVE");
      const taskIds = new Set(tasks.map((task) => task.id));
      const updates = db().entries.filter((entry) => entry.kind === "UPDATE" && taskIds.has(entry.taskId));
      const posted = people.filter((person) => updates.some((entry) => entry.personId === person.id && entry.workDate === today()));
      const rest = people.filter((person) => !posted.includes(person));
      const { workingDays } = db().organisation;
      const closed = !workingDays.includes(dayOfWeek(today())) || db().holidays.some((holiday) => holiday.date === today());
      const leave = rest.filter((person) => db().onLeave.some((one) => one.personId === person.id && one.date === today()));
      const off = closed ? rest : leave;
      const working = rest.filter((person) => !off.includes(person));
      const notPosted = working.filter((person) => tasks.some((task) => task.assigneeId === person.id && OPEN.includes(task.status)));
      const blocked = tasks.filter((task) => task.status === "BLOCKED" && people.some((person) => person.id === task.assigneeId)).map((task): T.Blocked => {
        const post = updates.filter((entry) => entry.taskId === task.id && entry.status === "BLOCKED").at(-1);
        return {
          task: { id: task.id, name: task.name }, project: namedProject(task.projectId), person: namedPerson(task.assigneeId),
          postedBy: post ? namedPerson(post.personId) : null, note: post?.text ?? null, writtenAt: post?.at ?? null, postedAt: post?.at ?? null,
        };
      }).sort((a, b) => (b.writtenAt ?? "").localeCompare(a.writtenAt ?? ""));
      return {
        date: today(), teamSize: people.length, peoplePosted: posted.length, peopleNotPosted: notPosted.length,
        peopleWithoutTasks: working.length - notPosted.length, peopleOff: off.length, blockedTasks: blocked.length,
        onLeave: leave.sort(byName).map(({ id, name }) => ({ id, name })), blocked,
        notPosted: notPosted.sort(byName).map((person) => ({
          id: person.id, name: person.name,
          lastUpdateDate: updates.filter((entry) => entry.personId === person.id).map((entry) => entry.workDate).sort().at(-1) ?? null,
        })),
      };
    }),
    personDay: (personId, date) => call(() => {
      const person = visiblePerson(personId);
      const day = date ?? today();
      if (day > today()) invalid("DATE_IN_FUTURE", "Choose today or an earlier day");
      const latest = new Map<string, EntryRow>();
      db().entries.filter((entry) => entry.kind === "UPDATE" && entry.personId === personId && entry.workDate === day)
        .forEach((entry) => latest.set(entry.taskId, entry));
      const done = [...latest.values()].sort((a, b) => b.at.localeCompare(a.at)).map((entry): T.DayTask => {
        const task = db().tasks.find((one) => one.id === entry.taskId)!;
        return {
          task: { id: task.id, name: task.name }, project: namedProject(task.projectId), status: entry.status!, dueDate: task.dueDate,
          update: { id: entry.id, note: entry.text, writtenAt: entry.at, postedAt: entry.at },
        };
      });
      const waiting = day !== today() ? [] : db().tasks.filter((task) => task.assigneeId === personId && OPEN.includes(task.status) && !latest.has(task.id)
        && db().projects.find((project) => project.id === task.projectId)?.status === "ACTIVE").sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .map((task): T.DayTask => ({ task: { id: task.id, name: task.name }, project: namedProject(task.projectId), status: task.status, dueDate: task.dueDate, update: null }));
      const tasks = [...done, ...waiting];
      return { person: { id: person.id, name: person.name }, date: day, total: day === today() ? tasks.length : null, updated: done.length, tasks };
    }),
  },

  location: {
    me: () => call(myLocation),
    consent: (choice, textVersion) => write(() => {
      const known: SharingRow | undefined = db().sharing[me().id];
      const on = choice === "ALLOWED" && (known?.consent !== "ALLOWED" || known.on);
      db().sharing[me().id] = {
        ...(known ?? { area: null, lat: null, lng: null, lastSentAt: null }), consent: choice, consentTextVersion: textVersion, on,
        changedAt: known && known.on === on ? known.changedAt : stamp(),
      };
      return myLocation();
    }),
    setSharing: (on) => write(() => {
      const known = db().sharing[me().id];
      if (known?.consent !== "ALLOWED") {
        if (on) conflict("CONSENT_REQUIRED", "Allow location first");
      } else if (known.on !== on) {
        known.on = on;
        known.changedAt = stamp();
      }
      return myLocation();
    }),
    team: (projectId) => call(() => {
      if (!managesPeople(me().role)) notAllowed("NOT_ALLOWED", "Only managers and admins can see where the team is");
      const people = team(projectId).sort(byName).map(personLocation);
      return { sharing: people.filter((person) => person.state === "SHARING").length, total: people.length, people };
    }),
    person: (personId) => call(() => personLocation(visiblePerson(personId))),
    deleteHistory: () => write(() => undefined),
  },

  calendar: {
    holidays: (year) => call(() => ({ items: db().holidays.filter((holiday) => holiday.date.startsWith(`${year}-`)).sort((a, b) => a.date.localeCompare(b.date)) })),
    setHoliday: (date, name) => write(() => {
      requireAdmin("Only admins can change holidays");
      if (!name.trim()) invalidField("name", "must not be blank");
      const holiday = { date, name: name.trim() };
      db().holidays = [...db().holidays.filter((one) => one.date !== date), holiday];
      return holiday;
    }),
    removeHoliday: (date) => write(() => {
      requireAdmin("Only admins can change holidays");
      db().holidays = db().holidays.filter((one) => one.date !== date);
    }),
    microsoft: () => call(() => {
      requireAdmin("Only admins can manage the connection to Microsoft 365");
      return microsoftStatus();
    }),
    connectMicrosoft: () => write(() => {
      requireAdmin("Only admins can manage the connection to Microsoft 365");
      const { microsoft } = db();
      if (!microsoft.available) conflict("MICROSOFT_NOT_SET_UP", "Microsoft 365 is not set up on this server");
      if (microsoft.connectedById) conflict("ALREADY_CONNECTED", "Microsoft 365 is already connected. Disconnect it first");
      microsoft.attempt = { state: id(), expiresAt: new Date(now().getTime() + 15 * 60_000).toISOString() };
      return { signInUrl: `/demo/microsoft-sign-in?state=${microsoft.attempt.state}`, expiresAt: microsoft.attempt.expiresAt };
    }),
    finishMicrosoft: (state, code) => write(() => {
      requireAdmin("Only admins can manage the connection to Microsoft 365");
      const { microsoft } = db();
      const attempt = microsoft.attempt;
      microsoft.attempt = null;
      save();
      if (microsoft.connectedById) conflict("ALREADY_CONNECTED", "Microsoft 365 is already connected. Disconnect it first");
      if (attempt?.state !== state || attempt.expiresAt < stamp()) conflict("MICROSOFT_LINK_EXPIRED", "This took too long or was already used. Start again");
      if (code === "not-an-admin") notAllowed("MICROSOFT_ADMIN_NEEDED", "Sign in to Microsoft as a Global Administrator or Privileged Role Administrator");
      Object.assign(microsoft, { connectedById: me().id, connectedAt: stamp(), problem: null });
      return microsoftStatus();
    }),
    disconnectMicrosoft: () => write(() => {
      requireAdmin("Only admins can manage the connection to Microsoft 365");
      if (!db().microsoft.connectedById) notFound("Connection");
      Object.assign(db().microsoft, { connectedById: null, connectedAt: null, problem: null });
    }),
  },
};

function signInAs(person: PersonRow): T.SignedIn {
  db().signedInAs = person.id;
  db().sessions = [
    ...db().sessions.filter((session) => !(session.personId === person.id && session.current)),
    { id: id(), personId: person.id, deviceName: browserName(), createdAt: stamp(), lastUsedAt: stamp(), current: true },
  ];
  return {
    accessToken: "demo", accessTokenExpiresInSeconds: 900, refreshToken: id(),
    person: { id: person.id, name: person.name, role: person.role },
  };
}

function browserName() {
  const agent = navigator.userAgent;
  const browser = /Edg\//.test(agent) ? "Edge" : /Firefox\//.test(agent) ? "Firefox" : /Chrome\//.test(agent) ? "Chrome" : "Safari";
  return `${browser} on ${/Mac/.test(agent) ? "Mac" : /Windows/.test(agent) ? "Windows" : /Android/.test(agent) ? "Android" : "this computer"}`;
}

/** For the preview panel: skips the sign-in screens. */
export function previewAs(personId: string) {
  signInAs(findPerson(personId));
  save();
}
