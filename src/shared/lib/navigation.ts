/**
 * Browser navigation seam for hosted-payment and signed-download redirects.
 * Keeping the call in one helper makes the destination auditable and lets
 * unit tests replace the browser navigation without touching jsdom internals.
 */
export function assignLocation(url: string): void {
  window.location.assign(url);
}
