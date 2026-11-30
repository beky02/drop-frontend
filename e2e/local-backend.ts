// The only backends a test may sign up random +2519… numbers on: this machine's drop-backend, never one that sends real
// SMS to a stranger (F12e review SEC3; F12f: the page budgets lacked it). Shared by the smoke and the page budgets.
const LOCAL_HOSTS: readonly string[] = ["localhost", "127.0.0.1"];

/** True when `base` (an API base URL) is a drop-backend on this machine. */
export function isLocalBackend(base: string): boolean {
  try {
    return LOCAL_HOSTS.includes(new URL(base).hostname);
  } catch {
    return false;
  }
}
