import type * as T from "./types";

/**
 * Every backend call the web app makes. The mock in lib/mock implements this today. To wire the real backend, write
 * a second implementation with fetch and choose it in lib/api/index.ts: no screen has to change.
 *
 * - `version` is sent as If-Match. A stale one answers 412 STALE_VERSION.
 * - `key` is sent as Idempotency-Key, so a retry can't create something twice.
 * - Every failure is an ApiError.
 */
export interface Api {
  auth: {
    /** POST /v1/auth/otp */
    sendCode(phone: string): Promise<T.CodeSent>;
    /** POST /v1/auth/token */
    signIn(challengeId: string, code: string, deviceName?: string): Promise<T.SignedIn>;
    /** POST /v1/auth/refresh */
    refresh(refreshToken: string): Promise<Omit<T.SignedIn, "person">>;
    /** POST /v1/auth/logout */
    signOut(): Promise<void>;
    /** GET /v1/auth/sessions */
    sessions(): Promise<{ items: T.Session[] }>;
    /** DELETE /v1/auth/sessions/{id} */
    endSession(id: string): Promise<void>;
  };
  people: {
    /** GET /v1/people */
    list(filter?: T.PeopleFilter & T.PageRequest): Promise<T.Page<T.PersonSummary>>;
    /** POST /v1/people */
    add(person: T.NewPerson, key: string): Promise<{ id: string; status: T.PersonStatus; version: number }>;
    /** GET /v1/people/me */
    me(): Promise<T.Person>;
    /** GET /v1/people/{id} */
    get(id: string): Promise<T.Person>;
    /** PATCH /v1/people/{id} */
    change(id: string, version: number, change: T.ChangePerson): Promise<T.Person>;
    /** POST /v1/people/{id}/invite */
    inviteAgain(id: string): Promise<void>;
    /** POST /v1/people/{id}/deactivate */
    deactivate(id: string): Promise<void>;
  };
  organisation: {
    /** GET /v1/organisation */
    get(): Promise<T.Organisation>;
    /** PATCH /v1/organisation */
    change(version: number, change: T.ChangeOrganisation): Promise<T.Organisation>;
  };
  projects: {
    /** GET /v1/projects */
    list(filter?: T.ProjectFilter & T.PageRequest): Promise<T.Page<T.ProjectSummary>>;
    /** POST /v1/projects */
    create(project: T.NewProject, key: string): Promise<{ id: string; version: number }>;
    /** GET /v1/projects/{id} */
    get(id: string): Promise<T.Project>;
    /** PATCH /v1/projects/{id} */
    change(id: string, version: number, change: T.ChangeProject): Promise<T.Project>;
    /** GET /v1/projects/{id}/members */
    members(id: string): Promise<{ items: T.Member[] }>;
    /** PUT /v1/projects/{id}/members/{personId} */
    addMember(id: string, personId: string): Promise<void>;
    /** DELETE /v1/projects/{id}/members/{personId} */
    removeMember(id: string, personId: string): Promise<void>;
  };
  tasks: {
    /** GET /v1/tasks */
    list(filter?: T.TaskFilter & T.PageRequest): Promise<T.TaskPage>;
    /** POST /v1/tasks */
    create(task: T.NewTask, key: string): Promise<T.Task>;
    /** GET /v1/tasks/{id} */
    get(id: string): Promise<T.Task>;
    /** PATCH /v1/tasks/{id} */
    change(id: string, version: number, change: T.ChangeTask): Promise<T.Task>;
    /** PUT /v1/tasks/{id}/assignee */
    reassign(id: string, version: number, assigneeId: string): Promise<T.Task>;
    /** DELETE /v1/tasks/{id} */
    cancel(id: string): Promise<void>;
  };
  updates: {
    /** GET /v1/updates */
    list(filter?: T.UpdateFilter & T.PageRequest): Promise<T.Page<T.Update>>;
    /** POST /v1/updates */
    post(update: T.NewUpdate, key: string): Promise<T.Update>;
    /** GET /v1/updates/{id} */
    get(id: string): Promise<T.Update>;
    /** GET /v1/threads/{taskId} */
    thread(taskId: string): Promise<T.Page<T.ThreadEntry>>;
    /** POST /v1/threads/{taskId}/comments */
    comment(taskId: string, comment: T.NewComment, key: string): Promise<T.ThreadEntry>;
    /** DELETE /v1/threads/{taskId}/comments/{id} */
    deleteComment(taskId: string, id: string): Promise<void>;
  };
  files: {
    /** POST /v1/files */
    start(file: T.NewFile): Promise<T.Upload>;
    /** PUT to the storage address `start` gave, not to our backend. */
    send(upload: T.Upload, file: File): Promise<void>;
    /** POST /v1/files/{id}/complete */
    complete(id: string): Promise<T.FileInfo>;
    /** GET /v1/files/{id} */
    get(id: string): Promise<T.FileInfo>;
    /** GET /v1/files/{id}/link */
    link(id: string): Promise<T.FileLink>;
    /** DELETE /v1/files/{id} */
    remove(id: string): Promise<void>;
  };
  notifications: {
    /** GET /v1/notifications */
    list(page?: T.PageRequest): Promise<T.NotificationPage>;
    /** POST /v1/notifications/{id}/read */
    markRead(id: string): Promise<void>;
    /** POST /v1/notifications/read-all */
    markAllRead(): Promise<void>;
    /** GET /v1/notifications/preferences */
    preferences(): Promise<T.NotificationPreferences>;
    /** PUT /v1/notifications/preferences */
    setPreferences(preferences: T.NotificationPreferences): Promise<T.NotificationPreferences>;
    /** POST /v1/notifications/reminders */
    remind(personIds: string[]): Promise<T.RemindersSent>;
  };
  dashboard: {
    /** GET /v1/dashboard/team-today */
    teamToday(projectId?: string): Promise<T.TeamToday>;
    /** GET /v1/dashboard/people/{id} */
    personDay(personId: string, date?: T.LocalDate): Promise<T.PersonDay>;
  };
  location: {
    /** GET /v1/location/me */
    me(): Promise<T.MyLocation>;
    /** POST /v1/location/consent */
    consent(choice: T.ConsentChoice, textVersion: string): Promise<T.MyLocation>;
    /** PUT /v1/location/sharing */
    setSharing(on: boolean): Promise<T.MyLocation>;
    /** GET /v1/location/team */
    team(projectId?: string): Promise<T.TeamLocation>;
    /** GET /v1/location/people/{id} */
    person(id: string): Promise<T.PersonLocation>;
    /** DELETE /v1/location/me/history */
    deleteHistory(): Promise<void>;
  };
  calendar: {
    /** GET /v1/holidays */
    holidays(year: number): Promise<{ items: T.Holiday[] }>;
    /** PUT /v1/holidays/{date} */
    setHoliday(date: T.LocalDate, name: string): Promise<T.Holiday>;
    /** DELETE /v1/holidays/{date} */
    removeHoliday(date: T.LocalDate): Promise<void>;
    /** GET /v1/integrations/microsoft */
    microsoft(): Promise<T.MicrosoftStatus>;
    /** POST /v1/integrations/microsoft */
    connectMicrosoft(): Promise<T.MicrosoftStarted>;
    /** POST /v1/integrations/microsoft/finish */
    finishMicrosoft(state: string, code: string): Promise<T.MicrosoftStatus>;
    /** DELETE /v1/integrations/microsoft */
    disconnectMicrosoft(): Promise<void>;
  };
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly traceId?: string;
  readonly fields: Record<string, string>;

  constructor(problem: T.Problem) {
    super(problem.title);
    this.name = "ApiError";
    this.status = problem.status;
    this.code = problem.code;
    this.traceId = problem.traceId;
    this.fields = Object.fromEntries((problem.errors ?? []).map((error) => [error.field, error.message]));
  }
}
