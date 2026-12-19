// Lightweight preferences in localStorage, validated on every read.
import type { ActiveSession, UserPreferences } from '../types/models'

export const PREFS_KEY = 'brm:prefs'
export const ACTIVE_SESSION_KEY = 'brm:active-session'

export const DEFAULT_PREFS: UserPreferences = {
  theme: 'system',
  fontSize: 'default',
  reducedMotion: false,
  onboarded: false,
  readerName: '',
  libraryView: 'grid',
  librarySort: 'recent',
  seeded: false,
}

const obj = (raw: unknown) => (raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {})
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d)
const oneOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d)

export function cleanPrefs(raw: unknown): UserPreferences {
  const r = obj(raw)
  const d = DEFAULT_PREFS
  return {
    theme: oneOf(r.theme, ['system', 'light', 'dark'] as const, d.theme),
    fontSize: oneOf(r.fontSize, ['small', 'default', 'large', 'xlarge'] as const, d.fontSize),
    reducedMotion: bool(r.reducedMotion, d.reducedMotion),
    onboarded: r.onboarded === true,
    readerName: typeof r.readerName === 'string' ? r.readerName.trim().slice(0, 40) : '',
    libraryView: oneOf(r.libraryView, ['grid', 'list'] as const, d.libraryView),
    librarySort: oneOf(r.librarySort, ['recent', 'title', 'author', 'progress', 'updated'] as const, d.librarySort),
    seeded: r.seeded === true,
  }
}

export function cleanActive(raw: unknown): ActiveSession | null {
  const r = obj(raw)
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
  if (typeof r.id !== 'string' || typeof r.bookId !== 'string' || n(r.startedAt) === null) return null
  return {
    id: r.id,
    bookId: r.bookId,
    startedAt: r.startedAt as number,
    accumulatedMs: Math.max(0, n(r.accumulatedMs) ?? 0),
    runningSince: n(r.runningSince),
    startPage: n(r.startPage),
    startMin: n(r.startMin),
  }
}

export function readJSON(key: string): unknown {
  try {
    const s = localStorage.getItem(key)
    return s ? JSON.parse(s) : null
  } catch {
    return null
  }
}

export function writeJSON(key: string, value: unknown): boolean {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
