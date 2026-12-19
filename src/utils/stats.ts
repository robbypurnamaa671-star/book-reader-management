// Reading statistics. Everything is derived from the user's stored records;
// nothing is estimated or invented.
import type { AppData, Book } from '../types/models'
import { addDays, addMonths, dayOf, startOfMonth, startOfWeek, todayISO } from './date'

export interface Totals {
  books: number
  completed: number
  reading: number
  want: number
  pages: number
  minutes: number
  sessions: number
  avgSessionMin: number
  notes: number
}

export function totals(d: AppData): Totals {
  const pages = d.progress.reduce((s, e) => s + (e.unit === 'page' ? Math.max(0, e.to - e.from) : 0), 0)
  const sec = d.sessions.reduce((s, x) => s + x.durationSec, 0)
  return {
    books: d.books.length,
    completed: d.books.filter((b) => b.status === 'completed').length,
    reading: d.books.filter((b) => b.status === 'reading').length,
    want: d.books.filter((b) => b.status === 'want').length,
    pages,
    minutes: sec / 60,
    sessions: d.sessions.length,
    avgSessionMin: d.sessions.length ? sec / 60 / d.sessions.length : 0,
    notes: d.notes.length,
  }
}

export interface Bucket {
  key: string
  label: string
  value: number
}

const monthLabel = new Intl.DateTimeFormat('en-GB', { month: 'short' })
const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const parse = (iso: string) => new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10))

/** The last `n` months ending with the current one. */
export function monthKeys(n: number, today = todayISO()): string[] {
  const first = addMonths(startOfMonth(today), -(n - 1))
  return Array.from({ length: n }, (_, i) => addMonths(first, i).slice(0, 7))
}

export function booksCompletedPerMonth(d: AppData, n = 12, today = todayISO()): Bucket[] {
  const keys = monthKeys(n, today)
  const counts = new Map(keys.map((k) => [k, 0]))
  for (const b of d.books) {
    if (b.status !== 'completed' || !b.finishedAt) continue
    const k = dayOf(b.finishedAt).slice(0, 7)
    if (counts.has(k)) counts.set(k, counts.get(k)! + 1)
  }
  return keys.map((k) => ({ key: k, label: monthLabel.format(parse(k + '-01')), value: counts.get(k)! }))
}

export function pagesPerMonth(d: AppData, n = 12, today = todayISO()): Bucket[] {
  const keys = monthKeys(n, today)
  const sums = new Map(keys.map((k) => [k, 0]))
  for (const e of d.progress) {
    if (e.unit !== 'page') continue
    const k = e.date.slice(0, 7)
    if (sums.has(k)) sums.set(k, sums.get(k)! + Math.max(0, e.to - e.from))
  }
  return keys.map((k) => ({ key: k, label: monthLabel.format(parse(k + '-01')), value: sums.get(k)! }))
}

/** Reading minutes per week (Monday-based) for the last `n` weeks. */
export function minutesPerWeek(d: AppData, n = 8, today = todayISO()): Bucket[] {
  const last = startOfWeek(today)
  const keys = Array.from({ length: n }, (_, i) => addDays(last, -7 * (n - 1 - i)))
  const sums = new Map(keys.map((k) => [k, 0]))
  for (const s of d.sessions) {
    const k = startOfWeek(s.date)
    if (sums.has(k)) sums.set(k, sums.get(k)! + s.durationSec / 60)
  }
  return keys.map((k) => ({ key: k, label: shortDate.format(parse(k)), value: Math.round(sums.get(k)!) }))
}

export interface DayActivity {
  date: string
  pages: number
  minutes: number
  sessions: number
}

/** Pages and minutes per day between from and to (inclusive). */
export function dailyActivity(d: AppData, from: string, to: string): Map<string, DayActivity> {
  const m = new Map<string, DayActivity>()
  const get = (date: string) => {
    let a = m.get(date)
    if (!a) m.set(date, (a = { date, pages: 0, minutes: 0, sessions: 0 }))
    return a
  }
  for (const e of d.progress) if (e.unit === 'page' && e.date >= from && e.date <= to) get(e.date).pages += Math.max(0, e.to - e.from)
  for (const s of d.sessions)
    if (s.date >= from && s.date <= to) {
      const a = get(s.date)
      a.minutes += s.durationSec / 60
      a.sessions++
    }
  return m
}

/** Pages read per day for the last `n` days. */
export function activityOverTime(d: AppData, n = 30, today = todayISO()): Bucket[] {
  const from = addDays(today, -(n - 1))
  const act = dailyActivity(d, from, today)
  return Array.from({ length: n }, (_, i) => {
    const k = addDays(from, i)
    const a = act.get(k)
    return { key: k, label: shortDate.format(parse(k)), value: a ? a.pages : 0 }
  })
}

export function topGenres(d: AppData, n = 5): { name: string; count: number }[] {
  const m = new Map<string, number>()
  for (const b of d.books) {
    if (!b.category || b.status === 'want') continue
    m.set(b.category, (m.get(b.category) ?? 0) + 1)
  }
  return [...m.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, n)
}

export interface YearSummary {
  year: string
  completed: number
  pages: number
  minutes: number
  sessions: number
  added: number
}

export function yearSummary(d: AppData, year: string): YearSummary {
  const inY = (date: string) => date.startsWith(year)
  return {
    year,
    completed: d.books.filter((b) => b.status === 'completed' && b.finishedAt && inY(dayOf(b.finishedAt))).length,
    pages: d.progress.reduce((s, e) => s + (e.unit === 'page' && inY(e.date) ? Math.max(0, e.to - e.from) : 0), 0),
    minutes: d.sessions.reduce((s, x) => s + (inY(x.date) ? x.durationSec / 60 : 0), 0),
    sessions: d.sessions.filter((s) => inY(s.date)).length,
    added: d.books.filter((b) => inY(dayOf(b.createdAt))).length,
  }
}

/** Years that have any activity, newest first. */
export function activeYears(d: AppData, today = todayISO()): string[] {
  const ys = new Set<string>([today.slice(0, 4)])
  for (const b of d.books) {
    ys.add(dayOf(b.createdAt).slice(0, 4))
    if (b.finishedAt) ys.add(dayOf(b.finishedAt).slice(0, 4))
  }
  for (const s of d.sessions) ys.add(s.date.slice(0, 4))
  for (const e of d.progress) ys.add(e.date.slice(0, 4))
  return [...ys].sort().reverse()
}

export type ActivityItem =
  | { kind: 'session'; at: string; bookId: string; minutes: number; pages: number; id: string }
  | { kind: 'progress'; at: string; bookId: string; from: number; to: number; unit: 'page' | 'minute'; id: string }
  | { kind: 'finished'; at: string; bookId: string; id: string }
  | { kind: 'added'; at: string; bookId: string; id: string }

export function recentActivity(d: AppData, n = 10): ActivityItem[] {
  const items: ActivityItem[] = []
  for (const s of d.sessions) items.push({ kind: 'session', at: s.endedAt, bookId: s.bookId, minutes: s.durationSec / 60, pages: s.pagesRead, id: 's' + s.id })
  // Progress made inside a session is already shown by the session.
  for (const e of d.progress) if (!e.sessionId) items.push({ kind: 'progress', at: e.createdAt, bookId: e.bookId, from: e.from, to: e.to, unit: e.unit, id: 'p' + e.id })
  for (const b of d.books) {
    if (b.finishedAt) items.push({ kind: 'finished', at: b.finishedAt, bookId: b.id, id: 'f' + b.id })
    items.push({ kind: 'added', at: b.createdAt, bookId: b.id, id: 'a' + b.id })
  }
  return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, n)
}

/** Consecutive days with any reading, ending today or yesterday. Shown softly, never as a demand. */
export function readingDaysInRow(d: AppData, today = todayISO()): number {
  const days = new Set<string>()
  for (const s of d.sessions) days.add(s.date)
  for (const e of d.progress) if (e.to > e.from) days.add(e.date)
  let cur = days.has(today) ? today : addDays(today, -1)
  let n = 0
  while (days.has(cur) && n < 3660) {
    n++
    cur = addDays(cur, -1)
  }
  return n
}

/** The book the user most likely wants to continue: most recent activity among those being read. */
export function continueBook(books: Book[]): Book | null {
  const reading = books.filter((b) => b.status === 'reading')
  if (!reading.length) return null
  return reading.sort((a, b) => (b.lastActivityAt || b.updatedAt).localeCompare(a.lastActivityAt || a.updatedAt))[0]
}
