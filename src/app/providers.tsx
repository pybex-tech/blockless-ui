"use client";

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CircleAlert, CircleCheck } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Toaster } from "sonner";
import { ApiError } from "@/lib/api";
import { loadPage } from "@/lib/session";

/** The session has ended. A full page load also clears what the last person had on screen. */
function signInAgain(error: unknown) {
  if (error instanceof ApiError && error.code === "SIGN_IN_REQUIRED") loadPage("/sign-in");
}

/**
 * What one backend service saves reaches the others a moment later, usually within a second. So what is on screen is loaded
 * again right after a change, and twice more.
 */
const RELOAD_AFTER = [0, 1000, 3000];

/** File links are left alone: a new link to the same picture would make it load again. */
const reload = (client: QueryClient) => void client.invalidateQueries({ predicate: (query) => query.queryKey[0] !== "file-link" });

/** No answer, a busy backend, or something so new that not every service knows it yet. */
const mayPass = (error: unknown) => error instanceof ApiError && [0, 404, 503].includes(error.status);

function createClient() {
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError: signInAgain }),
    mutationCache: new MutationCache({
      onError: signInAgain,
      onSuccess: () => RELOAD_AFTER.forEach((wait) => setTimeout(() => reload(client), wait)),
    }),
    defaultOptions: {
      // "always": say that there is no internet, instead of waiting for it without a word
      mutations: { networkMode: "always" },
      queries: {
        networkMode: "always",
        refetchOnReconnect: true,
        staleTime: 10_000,
        retry: (failures, error) => failures < 2 && mayPass(error),
        retryDelay: 700,
      },
    },
  });
  return client;
}

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(createClient);
  return (
    <QueryClientProvider client={client}>
      {children}
      <Toaster position="top-center" gap={8} icons={{ success: <CircleCheck className="size-5 text-[#7fe0c4]" />, error: <CircleAlert className="size-5 text-[#ffb39c]" /> }}
        toastOptions={{ unstyled: true, classNames: { toast: "flex w-full items-center gap-3 rounded-control bg-ink px-4 py-3.5 font-sans text-[15px] font-medium text-white shadow-float sm:w-[356px]" } }} />
    </QueryClientProvider>
  );
}
