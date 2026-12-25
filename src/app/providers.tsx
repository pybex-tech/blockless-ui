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

function createClient() {
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError: signInAgain }),
    mutationCache: new MutationCache({
      onError: signInAgain,
      onSuccess: () => void client.invalidateQueries(),
    }),
    defaultOptions: {
      queries: {
        staleTime: 10_000,
        retry: (failures, error) => failures < 1 && !(error instanceof ApiError),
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
