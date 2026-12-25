import { NextResponse, type NextRequest } from "next/server";
import { FRESH_COOKIE, PERSON_COOKIE } from "../session-cookies";

/*
 * The browser only talks to this app, and this app talks to the backend's gateway. That keeps the tokens in cookies that
 * no script on the page can read.
 */

export const ACCESS_COOKIE = "du_access";
export const REFRESH_COOKIE = "du_refresh";
/** Only our own session route ever gets the refresh token. */
const REFRESH_PATH = "/api/session";
/** As long as the backend keeps an unused session. The backend decides, this only tidies up the browser. */
const SESSION_SECONDS = 60 * 24 * 60 * 60;
const RENEW_BEFORE_SECONDS = 30;
const TIMEOUT_MILLISECONDS = 15_000;

const PASSED_ON = ["if-match", "idempotency-key"];

export type Tokens = { accessToken: string; accessTokenExpiresInSeconds: number; refreshToken: string };

/** Calls the backend. When it can't be reached, the answer is an error in the backend's own format. */
export async function askGateway(request: NextRequest, path: string, { method = request.method, body, token }: { method?: string; body?: string; token?: string } = {}): Promise<NextResponse> {
  const headers = new Headers();
  for (const name of PASSED_ON) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (body) headers.set("content-type", "application/json");
  if (token) headers.set("authorization", `Bearer ${token}`);
  // The gateway limits sign-ins per address. Only the last entry was added by our own load balancer, anyone can send the rest
  const visitor = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  if (visitor) headers.set("x-forwarded-for", visitor);
  try {
    const answer = await fetch(new URL(path, process.env.API_URL ?? "http://localhost:8080"), {
      method, headers, body: body || undefined, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MILLISECONDS),
    });
    const text = await answer.text();
    return new NextResponse(text || null, {
      status: answer.status,
      headers: { "cache-control": "no-store", ...(text && { "content-type": answer.headers.get("content-type") ?? "application/json" }) },
    });
  } catch (error) {
    console.error(`No answer from the gateway to ${method} ${path.split("?")[0]}:`, error);
    return problem(503, "TRY_AGAIN_LATER", "Try again in a minute");
  }
}

export function problem(status: number, code: string, title: string) {
  return NextResponse.json({ title, status, code }, { status, headers: { "cache-control": "no-store", "content-type": "application/problem+json" } });
}

/** Browsers say where a request was started. Another website has no business here, even with the person's cookies. */
export function fromAnotherSite(request: NextRequest): boolean {
  const from = request.headers.get("sec-fetch-site");
  return from !== null && from !== "same-origin";
}

export function keepSession(request: NextRequest, response: NextResponse, tokens: Tokens, personId: string) {
  const cookie = cookieFor(request);
  const lifetime = tokens.accessTokenExpiresInSeconds;
  response.cookies.set(ACCESS_COOKIE, tokens.accessToken, { ...cookie, httpOnly: true, path: "/api", maxAge: lifetime });
  response.cookies.set(REFRESH_COOKIE, tokens.refreshToken, { ...cookie, httpOnly: true, path: REFRESH_PATH, maxAge: SESSION_SECONDS });
  response.cookies.set(PERSON_COOKIE, personId, { ...cookie, path: "/", maxAge: SESSION_SECONDS });
  response.cookies.set(FRESH_COOKIE, "1", { ...cookie, path: "/", maxAge: Math.max(1, lifetime - RENEW_BEFORE_SECONDS) });
}

/** The browser then renews the session before its next call. */
export function dropAccessToken(request: NextRequest, response: NextResponse) {
  const cookie = cookieFor(request);
  response.cookies.set(ACCESS_COOKIE, "", { ...cookie, httpOnly: true, path: "/api", maxAge: 0 });
  response.cookies.set(FRESH_COOKIE, "", { ...cookie, path: "/", maxAge: 0 });
}

export function endSession(request: NextRequest, response: NextResponse) {
  const cookie = cookieFor(request);
  dropAccessToken(request, response);
  response.cookies.set(REFRESH_COOKIE, "", { ...cookie, httpOnly: true, path: REFRESH_PATH, maxAge: 0 });
  response.cookies.set(PERSON_COOKIE, "", { ...cookie, path: "/", maxAge: 0 });
}

/** This machine, or an address that only exists inside a home or office network. */
const LOCAL_HOST = /^(localhost|\[::1\]|127\.0\.0\.1|10(\.\d+){3}|192\.168(\.\d+){2}|172\.(1[6-9]|2\d|3[01])(\.\d+){2}|[a-z0-9-]+\.local)$/i;

/** Sent over HTTPS only, except while trying the app on a local address, where there is none. */
function cookieFor(request: NextRequest) {
  const host = (request.headers.get("host") ?? "").replace(/:\d+$/, "");
  return { secure: !LOCAL_HOST.test(host), sameSite: "strict" as const };
}
