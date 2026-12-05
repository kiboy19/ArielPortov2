import { createAuthClient } from "better-auth/react";

const baseURL = typeof window !== "undefined" ? window.location.origin : "http://localhost:5173";

export const authClient = createAuthClient({
  baseURL,
  fetchOptions: {
    // Resolve globalThis.fetch dynamically per request so test spies and polyfills work cleanly.
    customFetchImpl: (input, init) => globalThis.fetch(input, init),
  },
});

/** Refreshes the session atom and waits for any 10ms $sessionSignal-triggered refetch to settle. */
export async function settleSessionRefetch(refetch: () => Promise<void>): Promise<void> {
  await refetch();
  const sessionAtom = authClient.$store?.atoms?.session;
  if (!sessionAtom || !sessionAtom.get().isRefetching) {
    return;
  }

  await new Promise<void>((resolve) => {
    const unlisten = sessionAtom.listen((state) => {
      if (!state.isRefetching) {
        unlisten();
        resolve();
      }
    });
    if (!sessionAtom.get().isRefetching) {
      unlisten();
      resolve();
    }
  });
}
