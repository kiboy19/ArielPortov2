import { createAuthClient } from "better-auth/react";

const baseURL = typeof window !== "undefined" ? window.location.origin : "http://localhost:5173";

export const authClient = createAuthClient({
  baseURL,
  fetchOptions: {
    // Resolve globalThis.fetch dynamically per request so test spies and polyfills work cleanly.
    customFetchImpl: (input, init) => globalThis.fetch(input, init),
  },
});
