import { db } from "./mock/db";

/** Who is signed in in this browser, or null. Only call it in the browser. */
export const getSignedInId = (): string | null => db().signedInAs;

/** Opens a page with a full load, so nothing the last person had on screen or in memory stays behind. */
export function loadPage(path: string) {
  window.location.assign(path);
}
