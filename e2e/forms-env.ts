/*
 * What the forms' end-to-end test and its server agree on.
 */

/** The port of the forms' test server (e2e/api-server.ts); the site's own preview is on 4173. */
export const API_PORT = 4174

/**
 * The moment the forms run at, on the server and in the browser alike: 21:05 café time on Tuesday
 * 1 December 2026, while the café is open. A fixed clock keeps the test from failing in the last
 * minutes before 03:00, when no pickup time is left tonight.
 */
export const E2E_NOW = '2026-12-01T21:05:00Z'
