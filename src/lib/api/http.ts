import { currentPersonId, isFresh, loadPage } from "../session";
import { ApiError } from "./error";
import type { Problem } from "./types";

type Query = Record<string, string | number | undefined>;
type Options = {
  query?: Query;
  body?: unknown;
  /** Sent as If-Match. If someone changed the thing since, the answer is STALE_VERSION. */
  version?: number;
  /** Sent as Idempotency-Key, so a retry can't create something twice. */
  key?: string;
};

/** A call to the backend, through our own server (app/api/v1), which adds the access token. */
export async function call<T = void>(method: string, path: string, { query, body, version, key }: Options = {}): Promise<T> {
  await checkSession();
  const url = `/api/v1${path}${queryText(query)}`;
  const headers = { ...(version !== undefined && { "If-Match": String(version) }), ...(key && { "Idempotency-Key": key }) };
  let response = await send(method, url, body, headers);
  if (response.status === 401) {
    await renew();
    response = await send(method, url, body, headers);
  }
  return read<T>(response);
}

/** The calls that work before signing in. */
export const callSignedOut = async <T>(method: string, url: string, body: unknown) => read<T>(await send(method, url, body));

/** Who this page was opened for. */
let openedFor: string | null = null;

export function openFor(personId: string) {
  openedFor = personId;
}

export async function checkSession() {
  const person = currentPersonId();
  if (!person) throw signInAgain();
  openedFor ??= person;
  if (person !== openedFor) { // someone else signed in, in another tab
    loadPage("/");
    await new Promise(() => {}); // never goes on: the page is closing
  }
  if (!isFresh()) await renew();
}

/**
 * Gets a new access token. The backend ends the session when the same refresh token is used twice, so the lock lets one tab
 * do this at a time, and the others find the work done.
 */
async function renew() {
  await oneAtATime(async () => {
    if (isFresh()) return;
    if (!currentPersonId()) throw signInAgain();
    // keepalive: the new token must arrive even if this tab is closed right now
    await read(await send("PUT", "/api/session", undefined, {}, true));
  });
}

let running: Promise<void> | null = null;

/** Across all tabs. Browsers have no locks on a plain local network address, so there it is only within this tab. */
function oneAtATime(work: () => Promise<void>): Promise<void> {
  if (navigator.locks) return navigator.locks.request("daily-updates-session", work);
  running ??= work().finally(() => { running = null; });
  return running;
}

async function send(method: string, url: string, body?: unknown, headers: Record<string, string> = {}, keepalive = false): Promise<Response> {
  try {
    return await fetch(url, { method, headers: { ...headers, ...(body !== undefined && { "Content-Type": "application/json" }) }, body: body === undefined ? undefined : JSON.stringify(body), keepalive });
  } catch {
    throw noAnswer();
  }
}

async function read<T>(response: Response): Promise<T> {
  const text = await response.text().catch(() => { throw noAnswer(); });
  if (response.ok) return (text ? JSON.parse(text) : undefined) as T;
  throw new ApiError(problemIn(text) ?? { status: response.status, code: "UNEXPECTED", title: "Something went wrong" });
}

/** Null when something in between answered, such as a load balancer with a page of its own. */
function problemIn(text: string): Problem | null {
  try {
    const problem = JSON.parse(text) as Partial<Problem>;
    return problem.code && problem.title ? (problem as Problem) : null;
  } catch {
    return null;
  }
}

const signInAgain = () => new ApiError({ status: 401, code: "SIGN_IN_REQUIRED", title: "Sign in again" });
const noAnswer = () => new ApiError({ status: 0, code: "NO_ANSWER", title: "Check your internet connection, then try again" });

function queryText(query: Query = {}) {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) if (value !== undefined && value !== "") params.set(name, String(value));
  return params.size ? `?${params}` : "";
}
