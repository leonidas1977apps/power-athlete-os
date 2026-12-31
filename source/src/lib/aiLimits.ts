// Kept apart from the AI code, which is only loaded when a feature is used.

/** How long a progress report may take before it is given up, and the figure the screen promises. */
export const REPORT_LIMIT_MS = 90_000;
/** The same for one answer from the coach. */
export const CHAT_LIMIT_MS = 60_000;
/** One attempt's share of a limit, so a stuck request still leaves time to try again. */
export const ATTEMPT_MS = 45_000;
