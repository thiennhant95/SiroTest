/**
 * Product name, configurable at build/start time.
 *
 *   VITE_APP_NAME=VVTest pnpm dev
 *
 * Falls back to SiroTest. Used for the page title and in-app brand text so a
 * rebrand is an env change, not a code edit.
 */
export const APP_NAME = (import.meta.env.VITE_APP_NAME as string | undefined)?.trim() || "SiroTest";

/** First letter for the square logo badge. */
export const APP_INITIAL = APP_NAME.charAt(0).toUpperCase();

if (typeof document !== "undefined") {
  document.title = APP_NAME;
}
