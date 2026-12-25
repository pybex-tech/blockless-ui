"use client";

import { use, type ReactNode } from "react";
import { browser } from "react-dom";

/** Leaves the server render to the nearest Suspense fallback, for screens that depend on what this browser keeps. */
export function BrowserOnly({ children }: { children: ReactNode }) {
  use(browser("Depends on what this browser keeps."));
  return children;
}
