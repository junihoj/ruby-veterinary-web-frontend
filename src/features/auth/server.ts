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
  expireSessionAndRedirect,
  getPagePermission,
  getPageRequestContext,
  getPageSession,
  getPageSessionState,
  requireClientPage,
  requireSessionPage,
  requireStaffPage,
  type PageGuardOptions,
  type PageSessionState,
} from "./api/server/page-guards";
