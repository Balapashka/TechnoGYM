/**
 * Runs once when the Next.js server starts. Starts the daily UNIX Fit price
 * sync (src/lib/unix-sync.ts) — only in the Node.js runtime of a running
 * server, never during `next build`. UNIX_SYNC_DISABLED=true switches it off.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  if (process.env.UNIX_SYNC_DISABLED === "true") return;
  const { startUnixSyncScheduler } = await import("@/lib/unix-sync");
  startUnixSyncScheduler();
}
