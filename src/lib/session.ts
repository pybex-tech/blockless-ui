import { FRESH_COOKIE, PERSON_COOKIE } from "./session-cookies";

function cookie(name: string): string | null {
  const found = document.cookie.split("; ").find((one) => one.startsWith(`${name}=`));
  return found ? decodeURIComponent(found.slice(name.length + 1)) : null;
}

/** The ID of who is signed in in this browser, or null. Only call these two in the browser. */
export const currentPersonId = () => cookie(PERSON_COOKIE);
/** Whether the access token still works for a while. */
export const isFresh = () => cookie(FRESH_COOKIE) !== null;

/** Opens a page with a full load, so nothing the last person had on screen or in memory stays behind. */
export function loadPage(path: string) {
  window.location.assign(path);
}
