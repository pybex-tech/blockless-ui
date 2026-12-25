import { mockApi } from "../mock/server";
import type { Api } from "./client";

/** The one place to change when the real backend is wired in. */
export const api: Api = mockApi;

export { ApiError } from "./client";
export type * from "./types";
