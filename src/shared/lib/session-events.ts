/**
 * Browser event emitted when a protected BFF call reports an ended/invalid
 * session. The root provider listens and performs the safe redirect to login.
 */
export const SESSION_EXPIRED_EVENT = "rv:session-expired";

export function notifySessionExpired(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}
