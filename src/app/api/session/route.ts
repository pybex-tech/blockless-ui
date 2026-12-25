import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, askGateway, endSession, fromAnotherSite, keepSession, problem, REFRESH_COOKIE, type Tokens } from "@/lib/server/gateway";
import { PERSON_COOKIE } from "@/lib/session-cookies";

const notAllowed = () => problem(403, "NOT_ALLOWED", "Not allowed");
const signInAgain = () => problem(401, "SIGN_IN_REQUIRED", "Sign in again");

/** Signs in with a code. The page only gets to know who signed in, never the tokens. */
export async function POST(request: NextRequest) {
  if (fromAnotherSite(request)) return notAllowed();
  const answer = await askGateway(request, "/v1/auth/token", { body: await request.text() });
  if (!answer.ok) return answer;
  const { person, ...tokens }: Tokens & { person: { id: string } } = await answer.json();
  const response = NextResponse.json({ person }, { headers: { "cache-control": "no-store" } });
  keepSession(request, response, tokens, person.id);
  return response;
}

/**
 * Renews the session. The backend ends a session when a refresh token is used twice, so the browser makes sure that
 * only one of its tabs calls this at a time (see lib/api/http.ts).
 */
export async function PUT(request: NextRequest) {
  if (fromAnotherSite(request)) return notAllowed();
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  const person = request.cookies.get(PERSON_COOKIE)?.value;
  const answer = refreshToken && person ? await askGateway(request, "/v1/auth/refresh", { method: "POST", body: JSON.stringify({ refreshToken }) }) : signInAgain();
  if (answer.status === 401) endSession(request, answer);
  if (!answer.ok) return answer;
  const response = new NextResponse(null, { status: 204 });
  keepSession(request, response, await answer.json(), person!);
  return response;
}

/** Signs out. */
export async function DELETE(request: NextRequest) {
  if (fromAnotherSite(request)) return notAllowed();
  const answer = await askGateway(request, "/v1/auth/logout", { method: "POST", token: request.cookies.get(ACCESS_COOKIE)?.value });
  if (!answer.ok && answer.status !== 401) return answer; // 401 means the session had already ended
  const response = new NextResponse(null, { status: 204 });
  endSession(request, response);
  return response;
}
