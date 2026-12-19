// Reading progress calculations. Pure functions, unit-tested.
import type { Book, ProgressEntry, ReadingSession } from '../types/models'

export interface ProgressInfo {
  mode: 'pages' | 'time' | 'manual'
  /** 0–100, or null when unknown (manual mode / missing total). */
  pct: number | null
  current: number
  total: number | null
  remaining: number | null
  unit: 'page' | 'minute' | null
  label: string
}

/** Which measure applies to this book right now. */
export function modeOf(b: Pick<Book, 'format' | 'progressMode' | 'pages' | 'durationMin'>): ProgressInfo['mode'] {
  if (b.progressMode === 'manual') return 'manual'
  if (b.format === 'audiobook' && b.progressMode === 'time') return b.durationMin ? 'time' : 'manual'
  return b.pages ? 'pages' : 'manual'
}

export function bookProgress(b: Book): ProgressInfo {
  const mode = modeOf(b)
  if (mode === 'pages') {
    const total = b.pages!
    const current = Math.min(b.currentPage, total)
    const pct = b.status === 'completed' ? 100 : pctOf(current, total)
    return { mode, pct, current, total, remaining: total - current, unit: 'page', label: `Page ${current} of ${total}` }
  }
  if (mode === 'time') {
    const total = b.durationMin!
    const current = Math.min(b.currentMin, total)
    const pct = b.status === 'completed' ? 100 : pctOf(current, total)
    return { mode, pct, current, total, remaining: total - current, unit: 'minute', label: `${fmtHM(current)} of ${fmtHM(total)}` }
  }
  const pct = b.status === 'completed' ? 100 : null
  return { mode, pct, current: 0, total: null, remaining: null, unit: null, label: b.status === 'completed' ? 'Finished' : b.status === 'reading' ? 'In progress' : 'Not started' }
}

/** Percentage rounded down, so 319/320 shows 99 %, never a premature 100 %. */
export function pctOf(current: number, total: number): number {
  if (!total || total <= 0) return 0
  return Math.max(0, Math.min(100, Math.floor((current / total) * 100)))
}

export function fmtHM(min: number): string {
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  return h ? `${h} h ${m} min` : `${m} min`
}

/** Pages read from progress history (forward movement only). */
export function pagesFromEntries(entries: ProgressEntry[]): number {
  return entries.reduce((s, e) => s + (e.unit === 'page' ? Math.max(0, e.to - e.from) : 0), 0)
}

export function minutesFromEntries(entries: ProgressEntry[]): number {
  return entries.reduce((s, e) => s + (e.unit === 'minute' ? Math.max(0, e.to - e.from) : 0), 0)
}

/** Validate a new position. Returns an error message, or null when valid. */
export function validatePosition(value: number, total: number | null, unit: 'page' | 'minute'): string | null {
  if (!Number.isFinite(value) || value < 0 || !Number.isInteger(value)) return `Enter a whole number of ${unit}s.`
  if (total !== null && value > total) return unit === 'page' ? `This book has ${total} pages.` : `This audiobook is ${total} minutes long.`
  return null
}

/** True when the new position reaches the end of the book. */
export const reachesEnd = (value: number, total: number | null) => total !== null && total > 0 && value >= total

/** Sum of the session minutes for one book. */
export const sessionMinutes = (sessions: ReadingSession[]) => sessions.reduce((s, x) => s + x.durationSec, 0) / 60
