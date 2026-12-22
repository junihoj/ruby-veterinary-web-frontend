import { setupServer } from "msw/node";

/**
 * Shared MSW server for unit/component tests. Tests register handlers with
 * `server.use(...)`; unhandled requests fail loudly so tests never hit the
 * network accidentally.
 */
export const server = setupServer();
