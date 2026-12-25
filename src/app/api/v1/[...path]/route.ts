import type { NextRequest } from "next/server";
import { ACCESS_COOKIE, askGateway, dropAccessToken, fromAnotherSite, problem } from "@/lib/server/gateway";

/** Letters, digits and dashes only, so an address can't be written in a way the gateway reads differently. */
const PATH = /^\/v1(\/[A-Za-z0-9-]+)+$/;
/** These answer with tokens or end the session. The browser uses /api/session instead. */
const NOT_HERE = ["/v1/auth/token", "/v1/auth/refresh", "/v1/auth/logout"];
const WITHOUT_SIGN_IN = "/v1/auth/otp";

/** Passes a call on to the backend with the access token from the cookie. */
async function passOn(request: NextRequest) {
  if (fromAnotherSite(request)) return problem(403, "NOT_ALLOWED", "Not allowed");
  const path = request.nextUrl.pathname.slice("/api".length);
  if (!PATH.test(path) || NOT_HERE.includes(path)) return problem(404, "NOT_FOUND", "Not found");
  const token = request.cookies.get(ACCESS_COOKIE)?.value;
  if (!token && path !== WITHOUT_SIGN_IN) return problem(401, "SIGN_IN_REQUIRED", "Sign in again");

  const body = request.method === "GET" ? undefined : await request.text();
  const answer = await askGateway(request, path + request.nextUrl.search, { body, token });
  if (answer.status === 401) dropAccessToken(request, answer);
  return answer;
}

export { passOn as DELETE, passOn as GET, passOn as PATCH, passOn as POST, passOn as PUT };
