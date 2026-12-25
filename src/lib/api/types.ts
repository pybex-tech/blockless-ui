/** The shapes the backend sends and expects. Field names match daily-updates-backend/contracts/openapi. */

export type Role = "EMPLOYEE" | "MANAGER" | "ADMIN";
export type PersonStatus = "INVITED" | "ACTIVE" | "DEACTIVATED";
export type ProjectStatus = "ACTIVE" | "ARCHIVED";
export type UpdateStatus = "PENDING" | "ON_TRACK" | "BLOCKED" | "COMPLETED";
export type TaskStatus = UpdateStatus | "CANCELLED";
export type DayOfWeek = "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY" | "SUNDAY";

/** 2026-12-24 */
export type LocalDate = string;
/** 09:30:00 */
export type LocalTime = string;
/** 2026-12-24T09:10:00Z */
export type Instant = string;

export type Named = { id: string; name: string };
export type Page<T> = { items: T[]; nextCursor: string | null };
export type PageRequest = { cursor?: string; limit?: number };

// Identity

export type CodeSent = { challengeId: string; expiresInSeconds: number; resendAfterSeconds: number };
export type SignedIn = {
  accessToken: string;
  accessTokenExpiresInSeconds: number;
  refreshToken: string;
  person: { id: string; name: string; role: Role };
};
export type Session = { id: string; deviceName: string | null; createdAt: Instant; lastUsedAt: Instant; current: boolean };

// People

export type PersonSummary = {
  id: string;
  name: string;
  role: Role;
  status: PersonStatus;
  managerId: string | null;
  projectCount: number;
};
export type Person = {
  id: string;
  name: string;
  phone: string;
  workEmail: string | null;
  role: Role;
  status: PersonStatus;
  managerId: string | null;
  managerName: string | null;
  version: number;
};
export type NewPerson = {
  name: string;
  phone: string;
  role: Role;
  managerId?: string;
  projectIds?: string[];
  workEmail?: string;
};
export type ChangePerson = { name?: string; role?: Role; managerId?: string; workEmail?: string };
export type PeopleFilter = { q?: string; role?: Role; managerId?: string };

export type Organisation = {
  id: string;
  name: string;
  timeZone: string;
  workingDays: DayOfWeek[];
  workStartsAt: LocalTime;
  workEndsAt: LocalTime;
  reminderAt: LocalTime;
  version: number;
};
export type ChangeOrganisation = Partial<Omit<Organisation, "id" | "version">>;

// Projects and tasks

export type ProjectSummary = {
  id: string;
  name: string;
  status: ProjectStatus;
  managerId: string;
  members: Named[];
  openTasks: number;
  myOpenTasks: number;
  updatesToday: number;
  version: number;
};
export type Project = {
  id: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  manager: Named;
  memberCount: number;
  version: number;
};
export type Member = { id: string; name: string; role: Role; projectManager: boolean };
export type NewProject = { name: string; description?: string; managerId: string; memberIds?: string[] };
export type ChangeProject = { name?: string; description?: string; managerId?: string; status?: ProjectStatus };
export type ProjectFilter = { q?: string; status?: ProjectStatus };

export type Task = {
  id: string;
  name: string;
  details: string | null;
  project: Named;
  assignee: Named;
  creator: Named;
  status: TaskStatus;
  dueDate: LocalDate;
  commentCount: number;
  updatedToday: boolean;
  version: number;
};
export type TaskPage = Page<Task> & { summary: { total: number; needUpdateToday: number } };
export type TaskFilter = { assigneeId?: string; projectId?: string; status?: TaskStatus; dueBefore?: LocalDate };
export type NewTask = { projectId: string; name: string; details?: string; assigneeId: string; dueDate: LocalDate };
export type ChangeTask = { name?: string; details?: string; dueDate?: LocalDate };

// Updates and comments

export type Update = {
  id: string;
  task: Named;
  project: Named;
  person: Named;
  status: UpdateStatus;
  note: string | null;
  fileIds: string[];
  workDate: LocalDate;
  writtenAt: Instant;
  postedAt: Instant;
};
export type NewUpdate = { taskId: string; status: UpdateStatus; note?: string; fileIds?: string[]; writtenAt?: Instant };
export type UpdateFilter = {
  personId?: string;
  projectId?: string;
  status?: UpdateStatus;
  date?: LocalDate;
  from?: LocalDate;
  to?: LocalDate;
};
export type ThreadEntry = {
  id: string;
  kind: "UPDATE" | "COMMENT";
  person: { id: string; name: string; role: Role };
  status: UpdateStatus | null;
  text: string | null;
  fileIds: string[];
  postedAt: Instant;
};
export type NewComment = { text?: string; fileIds?: string[] };

// Files

export type FileInfo = {
  id: string;
  name: string;
  contentType: string;
  sizeBytes: number;
  status: "WAITING" | "SCANNING" | "READY" | "REJECTED" | "DELETED";
  problem: "VIRUS_FOUND" | "NOT_WHAT_IT_CLAIMS" | null;
};
export type NewFile = { projectId: string; name: string; contentType: string; sizeBytes: number };
export type Upload = { id: string; uploadUrl: string; uploadHeaders: Record<string, string>; expiresInSeconds: number };
export type FileLink = { url: string; expiresInSeconds: number };

// Notifications

export type Topic = "TASKS" | "UPDATES" | "COMMENTS" | "REMINDERS";
export type Notification = {
  id: string;
  topic: Topic;
  actor: Named | null;
  title: string;
  body: string | null;
  task: Named | null;
  project: Named | null;
  createdAt: Instant;
  read: boolean;
};
export type NotificationPage = Page<Notification> & { unreadCount: number };
export type NotificationPreferences = {
  tasks: boolean;
  updates: boolean;
  comments: boolean;
  reminders: boolean;
  teams: boolean;
};
export type RemindersSent = { sent: number; skipped: number };

// Dashboard

export type Blocked = {
  task: Named;
  project: Named;
  person: Named;
  postedBy: Named | null;
  note: string | null;
  writtenAt: Instant | null;
  postedAt: Instant | null;
};
export type NotPosted = { id: string; name: string; lastUpdateDate: LocalDate | null };
export type TeamToday = {
  date: LocalDate;
  teamSize: number;
  peoplePosted: number;
  peopleNotPosted: number;
  peopleWithoutTasks: number;
  peopleOff: number;
  blockedTasks: number;
  onLeave: Named[];
  blocked: Blocked[];
  notPosted: NotPosted[];
};
export type DayTask = {
  task: Named;
  project: Named;
  status: TaskStatus;
  dueDate: LocalDate | null;
  update: { id: string; note: string | null; writtenAt: Instant; postedAt: Instant } | null;
};
/** total is null for earlier days, because which tasks were open then isn't known. */
export type PersonDay = { person: Named; date: LocalDate; total: number | null; updated: number; tasks: DayTask[] };

// Location

export type ConsentChoice = "ALLOWED" | "DECLINED";
export type LocationState = "SHARING" | "NO_POSITION" | "OFF" | "OUTSIDE_WORK_HOURS";
export type MyLocation = {
  consent: ConsentChoice | null;
  consentTextVersion: string | null;
  sharing: boolean;
  state: LocationState;
  sharingUntil: Instant | null;
  lastSentAt: Instant | null;
  manager: Named | null;
};
export type PersonLocation = {
  id: string;
  name: string;
  state: LocationState;
  area: string | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
  accuracyMetres: number | null;
  updatedAt: Instant | null;
  changedAt: Instant | null;
};
export type TeamLocation = { sharing: number; total: number; people: PersonLocation[] };

// Calendar

export type Holiday = { date: LocalDate; name: string };
export type MicrosoftStatus = {
  available: boolean;
  connected: boolean;
  connectedBy: Named | null;
  connectedAt: Instant | null;
  lastSyncAt: Instant | null;
  problem: "ACCESS_REMOVED" | "NOT_ALLOWED" | "NOT_ANSWERING" | null;
  outlook: MicrosoftUse | null;
  shifts: MicrosoftUse | null;
  peopleFound: number;
  peopleNotFound: Named[];
  peopleWithoutWorkEmail: number;
  teamsAlerts: boolean;
};
export type MicrosoftUse = "WORKING" | "NOT_ALLOWED" | "NOT_USED";
export type MicrosoftStarted = { signInUrl: string; expiresAt: Instant };

// Errors

export type Problem = {
  title: string;
  status: number;
  code: string;
  traceId?: string;
  errors?: { field: string; message: string }[];
};
