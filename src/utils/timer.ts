// Session timer maths. The timer is based on wall-clock timestamps, so it stays
// accurate while the app is in the background or the screen is locked.
import type { ActiveSession } from '../types/models'

export function elapsedMs(a: ActiveSession, now = Date.now()): number {
  return a.accumulatedMs + (a.runningSince !== null ? Math.max(0, now - a.runningSince) : 0)
}

export function pauseTimer(a: ActiveSession, now = Date.now()): ActiveSession {
  if (a.runningSince === null) return a
  return { ...a, accumulatedMs: elapsedMs(a, now), runningSince: null }
}

export function resumeTimer(a: ActiveSession, now = Date.now()): ActiveSession {
  if (a.runningSince !== null) return a
  return { ...a, runningSince: now }
}

export const isRunning = (a: ActiveSession) => a.runningSince !== null

/** Sessions longer than this are capped when saved (a forgotten timer should not record days). */
export const MAX_SESSION_SEC = 12 * 3600
