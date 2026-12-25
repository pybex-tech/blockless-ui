import { deviceName } from "../device-name";
import { currentPersonId } from "../session";
import { call, callSignedOut, checkSession, openFor } from "./http";
import { ApiError } from "./error";
import type * as T from "./types";

type List<Filter = unknown> = Filter & T.PageRequest;

/**
 * Every backend call the web app makes.
 *
 * - `version` is the one you read before the change. If someone else changed the thing since, the call fails with STALE_VERSION.
 * - `key` is any text that is new for each thing created. Send the same one again only to repeat a call.
 * - Every failure is an ApiError.
 */
export const api = {
  auth: {
    sendCode: (phone: string) => callSignedOut<T.CodeSent>("POST", "/api/v1/auth/otp", { phone }),
    async signIn(challengeId: string, code: string) {
      const signedIn = await callSignedOut<T.SignedIn>("POST", "/api/session", { challengeId, code, deviceName: deviceName() });
      if (currentPersonId() !== signedIn.person.id) {
        throw new ApiError({ status: 0, code: "COOKIES_REFUSED", title: "This browser didn't keep you signed in. Open this page in a normal browser window and allow cookies" });
      }
      openFor(signedIn.person.id);
      return signedIn;
    },
    async signOut() {
      await checkSession();
      await callSignedOut<void>("DELETE", "/api/session", undefined);
    },
    sessions: () => call<{ items: T.Session[] }>("GET", "/auth/sessions"),
    endSession: (id: string) => call("DELETE", `/auth/sessions/${id}`),
  },
  people: {
    list: (query?: List<T.PeopleFilter>) => call<T.Page<T.PersonSummary>>("GET", "/people", { query }),
    add: (body: T.NewPerson, key: string) => call<{ id: string; status: T.PersonStatus; version: number }>("POST", "/people", { body, key }),
    me: () => call<T.Person>("GET", "/people/me"),
    get: (id: string) => call<T.Person>("GET", `/people/${id}`),
    change: (id: string, version: number, body: T.ChangePerson) => call<T.Person>("PATCH", `/people/${id}`, { body, version }),
    inviteAgain: (id: string) => call("POST", `/people/${id}/invite`),
    deactivate: (id: string) => call("POST", `/people/${id}/deactivate`),
  },
  organisation: {
    get: () => call<T.Organisation>("GET", "/organisation"),
    change: (version: number, body: T.ChangeOrganisation) => call<T.Organisation>("PATCH", "/organisation", { body, version }),
  },
  projects: {
    list: (query?: List<T.ProjectFilter>) => call<T.Page<T.ProjectSummary>>("GET", "/projects", { query }),
    create: (body: T.NewProject, key: string) => call<{ id: string; version: number }>("POST", "/projects", { body, key }),
    get: (id: string) => call<T.Project>("GET", `/projects/${id}`),
    change: (id: string, version: number, body: T.ChangeProject) => call<T.Project>("PATCH", `/projects/${id}`, { body, version }),
    members: (id: string) => call<{ items: T.Member[] }>("GET", `/projects/${id}/members`),
    addMember: (id: string, personId: string) => call("PUT", `/projects/${id}/members/${personId}`),
    removeMember: (id: string, personId: string) => call("DELETE", `/projects/${id}/members/${personId}`),
  },
  tasks: {
    list: (query?: List<T.TaskFilter>) => call<T.TaskPage>("GET", "/tasks", { query }),
    create: (body: T.NewTask, key: string) => call<T.Task>("POST", "/tasks", { body, key }),
    get: (id: string) => call<T.Task>("GET", `/tasks/${id}`),
    change: (id: string, version: number, body: T.ChangeTask) => call<T.Task>("PATCH", `/tasks/${id}`, { body, version }),
    reassign: (id: string, version: number, assigneeId: string) => call<T.Task>("PUT", `/tasks/${id}/assignee`, { body: { assigneeId }, version }),
    cancel: (id: string) => call("DELETE", `/tasks/${id}`),
  },
  updates: {
    list: (query?: List<T.UpdateFilter>) => call<T.Page<T.Update>>("GET", "/updates", { query }),
    post: (body: T.NewUpdate, key: string) => call<T.Update>("POST", "/updates", { body, key }),
    /** Oldest first. */
    thread: (taskId: string, query?: List) => call<T.Page<T.ThreadEntry>>("GET", `/threads/${taskId}`, { query }),
    comment: (taskId: string, body: T.NewComment, key: string) => call<T.ThreadEntry>("POST", `/threads/${taskId}/comments`, { body, key }),
    deleteComment: (taskId: string, id: string) => call("DELETE", `/threads/${taskId}/comments/${id}`),
  },
  files: {
    start: (body: T.NewFile) => call<T.Upload>("POST", "/files", { body }),
    /** Goes straight to the file storage, with the link that `start` gave. */
    async send(upload: T.Upload, file: File) {
      const response = await fetch(upload.uploadUrl, { method: "PUT", headers: upload.uploadHeaders, body: file }).catch(() => null);
      if (!response?.ok) throw new ApiError({ status: response?.status ?? 0, code: "NOT_UPLOADED", title: "This file wasn't sent. Try again" });
    },
    complete: (id: string) => call<T.FileInfo>("POST", `/files/${id}/complete`),
    get: (id: string) => call<T.FileInfo>("GET", `/files/${id}`),
    link: (id: string) => call<T.FileLink>("GET", `/files/${id}/link`),
    remove: (id: string) => call("DELETE", `/files/${id}`),
  },
  notifications: {
    list: (query?: List) => call<T.NotificationPage>("GET", "/notifications", { query }),
    markRead: (id: string) => call("POST", `/notifications/${id}/read`),
    markAllRead: () => call("POST", "/notifications/read-all"),
    preferences: () => call<T.NotificationPreferences>("GET", "/notifications/preferences"),
    setPreferences: (body: T.NotificationPreferences) => call<T.NotificationPreferences>("PUT", "/notifications/preferences", { body }),
    remind: (personIds: string[]) => call<T.RemindersSent>("POST", "/notifications/reminders", { body: { personIds } }),
  },
  dashboard: {
    teamToday: (projectId?: string) => call<T.TeamToday>("GET", "/dashboard/team-today", { query: { projectId } }),
    personDay: (personId: string, date?: T.LocalDate) => call<T.PersonDay>("GET", `/dashboard/people/${personId}`, { query: { date } }),
  },
  location: {
    me: () => call<T.MyLocation>("GET", "/location/me"),
    consent: (choice: T.ConsentChoice, textVersion: string) => call<T.MyLocation>("POST", "/location/consent", { body: { choice, textVersion } }),
    setSharing: (on: boolean) => call<T.MyLocation>("PUT", "/location/sharing", { body: { on } }),
    team: (projectId?: string) => call<T.TeamLocation>("GET", "/location/team", { query: { projectId } }),
    person: (id: string) => call<T.PersonLocation>("GET", `/location/people/${id}`),
    deleteHistory: () => call("DELETE", "/location/me/history"),
  },
  calendar: {
    holidays: (year: number) => call<{ items: T.Holiday[] }>("GET", "/holidays", { query: { year } }),
    setHoliday: (date: T.LocalDate, name: string) => call<T.Holiday>("PUT", `/holidays/${date}`, { body: { name } }),
    removeHoliday: (date: T.LocalDate) => call("DELETE", `/holidays/${date}`),
    microsoft: () => call<T.MicrosoftStatus>("GET", "/integrations/microsoft"),
    connectMicrosoft: () => call<T.MicrosoftStarted>("POST", "/integrations/microsoft"),
    finishMicrosoft: (state: string, code: string) => call<T.MicrosoftStatus>("POST", "/integrations/microsoft/finish", { body: { state, code } }),
    disconnectMicrosoft: () => call("DELETE", "/integrations/microsoft"),
  },
};
