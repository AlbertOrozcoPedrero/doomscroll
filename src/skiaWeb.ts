/** Skia needs nothing loaded first on iOS / Android (see skiaWeb.web.ts for the web). */
export const loadSkia = (): Promise<void> => Promise.resolve();
