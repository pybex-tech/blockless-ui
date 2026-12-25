"use client";

import { keepPreviousData, queryOptions, useInfiniteQuery, useMutation, useQuery } from "@tanstack/react-query";
import { usePathname, useSearchParams } from "next/navigation";
import { useDeferredValue, useRef, useState } from "react";
import { toast } from "sonner";
import { messageOf } from "@/components/ui/states";
import { api, type Page } from "./api";
import { dayIn } from "./dates";
import { newId } from "./new-id";

export const meQuery = queryOptions({ queryKey: ["me"], queryFn: () => api.people.me(), staleTime: 60_000 });
export const organisationQuery = queryOptions({ queryKey: ["organisation"], queryFn: () => api.organisation.get(), staleTime: 60_000 });

/** The signed-in person. The app frame loads both of these before it shows any page. */
export const useMe = () => useQuery(meQuery).data!;
export const useOrganisation = () => useQuery(organisationQuery).data!;
export const useZone = () => useOrganisation().timeZone;
export const useToday = () => dayIn(useZone());

/** A list that loads more pages when asked. */
export function useList<T, P extends Page<T> = Page<T>>(key: unknown[], load: (cursor?: string) => Promise<P & Page<T>>, options: { enabled?: boolean } = {}) {
  const query = useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) => load(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    placeholderData: keepPreviousData,
    ...options,
  });
  return { ...query, items: query.data?.pages.flatMap((page) => page.items) };
}

/** Everyone or everything for a picker, where paging would get in the way. */
export const usePeople = (enabled = true) => useQuery({ queryKey: ["people", "all"], queryFn: () => loadAll((cursor) => api.people.list({ cursor, limit: 100 })), enabled });
export const useProjects = () => useQuery({ queryKey: ["projects", "all"], queryFn: () => loadAll((cursor) => api.projects.list({ cursor, limit: 100 })) });

/** Every page of a list, one after the other. */
export async function loadAll<T>(load: (cursor?: string) => Promise<Page<T>>): Promise<T[]> {
  const items: T[] = [];
  let cursor: string | undefined;
  do {
    const page = await load(cursor);
    items.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  return items;
}

/**
 * Something that changes data. Everything on screen reloads afterwards (see providers.tsx).
 *
 * @param options.quiet the caller shows the error itself, so there is no pop-up message
 */
export function useAction<Input = void, Output = unknown>(
  run: (input: Input) => Promise<Output>,
  options: { done?: string | ((output: Output, input: Input) => string | null); quiet?: boolean; onDone?: (output: Output, input: Input) => void } = {},
) {
  return useMutation({
    mutationFn: run,
    onSuccess: (output, input) => {
      const message = typeof options.done === "function" ? options.done(output, input) : options.done;
      if (message) toast.success(message);
      options.onDone?.(output, input);
    },
    onError: (error) => {
      if (!options.quiet) toast.error(messageOf(error));
    },
  });
}

/** The Idempotency-Key of a form: the same for every retry, and a new one after it worked. */
export function useSubmitKey() {
  const key = useRef<string | null>(null);
  return {
    get: () => (key.current ??= newId()),
    renew: () => { key.current = null; },
  };
}

/** Filters kept in the address, so they survive a reload and can be shared. */
export function useFilters<K extends string>(...names: K[]) {
  const params = useSearchParams();
  const pathname = usePathname();
  const values = Object.fromEntries(names.map((name) => [name, params.get(name) ?? ""])) as Record<K, string>;
  const set = (changes: Partial<Record<K, string>>) => {
    const next = new URLSearchParams(params);
    for (const [name, value] of Object.entries(changes) as [K, string][]) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    window.history.replaceState(null, "", next.size ? `${pathname}?${next}` : pathname);
  };
  return [values, set] as const;
}

/** What was typed in a search box, a moment behind so typing stays smooth. */
export function useSearch() {
  const [typed, setTyped] = useState("");
  return { typed, setTyped, search: useDeferredValue(typed.trim()) };
}
