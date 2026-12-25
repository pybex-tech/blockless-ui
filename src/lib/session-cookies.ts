/**
 * The two session cookies that scripts on the page can read. Neither lets anyone in: the tokens are in cookies that only
 * our server can read (see server/gateway.ts).
 */

/** The ID of the person signed in in this browser. */
export const PERSON_COOKIE = "du_person";
/** There while the access token works. The browser drops it by itself shortly before the token expires. */
export const FRESH_COOKIE = "du_fresh";
