import "server-only";

export {
  loginHandler,
  logoutHandler,
  refreshHandler,
  sessionHandler,
} from "./api/server/handler";
export {
  getPagePermission,
  getPageSession,
  requireClientPage,
  requireSessionPage,
  requireStaffPage,
  type PageGuardOptions,
} from "./api/server/page-guards";
export type {
  LoginRequest,
  LoginRequestParsed,
  LoginResponse,
  RefreshResponse,
  SessionResponse,
  SessionUserResponse,
} from "./api/schemas";
