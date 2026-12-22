import "server-only";

export {
  forgotPasswordHandler,
  loginHandler,
  logoutHandler,
  refreshHandler,
  registerHandler,
  resendVerificationHandler,
  resetPasswordHandler,
  sessionHandler,
  staffLoginHandler,
  verifyEmailHandler,
} from "./api/server/handler";
export {
  getPagePermission,
  getPageSession,
  requireClientPage,
  requireSessionPage,
  requireStaffPage,
  type PageGuardOptions,
} from "./api/server/page-guards";
