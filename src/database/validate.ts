// Record validation. Used when loading from IndexedDB, when saving, and when
// importing a backup: invalid records are dropped (and counted), valid ones are
// normalised. Relationships are checked too: notes, sessions and progress that
// point at a missing book are dropped, and collections lose ids of missing books.
import {
  BOOK_FORMATS, COLLECTIONS, GOAL_METRICS, GOAL_PERIODS, NOTE_TYPES, PRIORITIES, READING_STATUSES, REMINDER_KINDS,
  type AppData, type Book, type BookReview, type Category, type ProgressEntry, type ReadingCollection, type ReadingGoal,
  type ReadingNote, type ReadingReminder, type ReadingSession, type Recommendation,
} from '../types/models'
import { dayOf, isISODate } from '../utils/date'
import { emptyData } from './db'

export const LIMITS = {
  title: 200, author: 120, category: 40, publisher: 120, isbn: 20, description: 5000, notes: 10000,
  noteTitle: 120, noteContent: 10000, tag: 30, tags: 10, collection: 50, collectionDesc: 300,
  review: 5000, source: 120, reason: 1000, goalTitle: 80, unit: 20, sessionNote: 2000, message: 120,
  maxPages: 100000, maxMinutes: 100000,
}

type R = Record<string, unknown>
const isObj = (v: unknown): v is R => !!v && typeof v === 'object' && !Array.isArray(v)
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
const isTs = (v: unknown): v is string => typeof v === 'string' && v.length >= 10 && !Number.isNaN(Date.parse(v))
const ts = (v: unknown, d: string) => (isTs(v) ? new Date(v).toISOString() : d)
const optTs = (v: unknown) => (isTs(v) ? new Date(v).toISOString() : '')
const oneOf = <T extends string>(v: unknown, list: readonly T[]): T | null => (list.includes(v as T) ? (v as T) : null)
const id = (v: unknown) => (typeof v === 'string' && v.length > 0 && v.length <= 64 ? v : null)
const num = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null)
const int = (v: unknown, lo: number, hi: number) => {
  const n = num(v, lo, hi)
  return n === null ? null : Math.round(n)
}

export function cleanTags(v: unknown): string[] {
  if (!Array.isArray(v)) return []
  const out: string[] = []
  for (const t of v) {
    if (typeof t !== 'string') continue
    const s = t.trim().replace(/^#/, '').replace(/\s+/g, ' ').slice(0, LIMITS.tag).toLowerCase()
    if (s && !out.includes(s)) out.push(s)
    if (out.length >= LIMITS.tags) break
  }
  return out
}

function base(r: R) {
  const i = id(r.id)
  if (!i || !isTs(r.createdAt)) return null
  const createdAt = new Date(r.createdAt as string).toISOString()
  return { id: i, createdAt, updatedAt: ts(r.updatedAt, createdAt) }
}

export function cleanBook(r: unknown): Book | null {
  if (!isObj(r)) return null
  const b = base(r)
  const title = str(r.title, LIMITS.title).trim()
  if (!b || !title) return null
  const format = oneOf(r.format, BOOK_FORMATS) ?? 'physical'
  const pages = int(r.pages, 1, LIMITS.maxPages)
  const durationMin = int(r.durationMin, 1, LIMITS.maxMinutes)
  const year = int(r.year, 0, 3000)
  let progressMode = oneOf(r.progressMode, ['pages', 'time', 'manual'] as const) ?? 'pages'
  if (progressMode === 'time' && format !== 'audiobook') progressMode = 'pages'
  return {
    ...b,
    title,
    author: str(r.author, LIMITS.author).trim(),
    coverId: id(r.coverId) ?? '',
    category: str(r.category, LIMITS.category).trim(),
    pages,
    publisher: str(r.publisher, LIMITS.publisher).trim(),
    year: year || null,
    isbn: str(r.isbn, LIMITS.isbn).replace(/[^0-9Xx-]/g, ''),
    format,
    status: oneOf(r.status, READING_STATUSES) ?? 'want',
    rating: int(r.rating, 0, 5) ?? 0,
    description: str(r.description, LIMITS.description),
    notes: str(r.notes, LIMITS.notes),
    favorite: r.favorite === true,
    currentPage: Math.min(int(r.currentPage, 0, LIMITS.maxPages) ?? 0, pages ?? LIMITS.maxPages),
    durationMin,
    currentMin: Math.min(int(r.currentMin, 0, LIMITS.maxMinutes) ?? 0, durationMin ?? LIMITS.maxMinutes),
    progressMode,
    startedAt: optTs(r.startedAt),
    finishedAt: optTs(r.finishedAt),
    lastActivityAt: optTs(r.lastActivityAt),
  }
}

export function cleanProgress(r: unknown): ProgressEntry | null {
  if (!isObj(r)) return null
  const b = base(r)
  const bookId = id(r.bookId)
  const unit = oneOf(r.unit, ['page', 'minute'] as const)
  const from = int(r.from, 0, LIMITS.maxMinutes)
  const to = int(r.to, 0, LIMITS.maxMinutes)
  if (!b || !bookId || !unit || from === null || to === null) return null
  return { ...b, bookId, unit, from, to, date: isISODate(r.date) ? r.date : dayOf(b.createdAt), sessionId: id(r.sessionId) ?? '' }
}

export function cleanSession(r: unknown): ReadingSession | null {
  if (!isObj(r)) return null
  const b = base(r)
  const bookId = id(r.bookId)
  const dur = int(r.durationSec, 0, 86400)
  if (!b || !bookId || dur === null || !isTs(r.startedAt)) return null
  const startPage = int(r.startPage, 0, LIMITS.maxPages)
  const endPage = int(r.endPage, 0, LIMITS.maxPages)
  const startedAt = new Date(r.startedAt as string).toISOString()
  return {
    ...b, bookId, startedAt, endedAt: ts(r.endedAt, startedAt), date: isISODate(r.date) ? r.date : dayOf(startedAt),
    durationSec: dur, startPage, endPage, pagesRead: int(r.pagesRead, 0, LIMITS.maxPages) ?? 0, note: str(r.note, LIMITS.sessionNote),
  }
}

export function cleanGoal(r: unknown): ReadingGoal | null {
  if (!isObj(r)) return null
  const b = base(r)
  const metric = oneOf(r.metric, GOAL_METRICS)
  const period = oneOf(r.period, GOAL_PERIODS)
  const target = int(r.target, 1, 1000000)
  if (!b || !metric || !period || target === null) return null
  const startDate = isISODate(r.startDate) ? r.startDate : ''
  const endDate = isISODate(r.endDate) ? r.endDate : ''
  if (period === 'range' && (!startDate || !endDate || endDate < startDate)) return null
  return {
    ...b, title: str(r.title, LIMITS.goalTitle).trim(), metric, period, target, startDate, endDate,
    unitLabel: str(r.unitLabel, LIMITS.unit).trim(), manualProgress: int(r.manualProgress, 0, 1000000) ?? 0, paused: r.paused === true,
  }
}

export function cleanNote(r: unknown): ReadingNote | null {
  if (!isObj(r)) return null
  const b = base(r)
  const bookId = id(r.bookId)
  const content = str(r.content, LIMITS.noteContent)
  const title = str(r.title, LIMITS.noteTitle).trim()
  if (!b || !bookId || (!content.trim() && !title)) return null
  return {
    ...b, bookId, type: oneOf(r.type, NOTE_TYPES) ?? 'note', title, content,
    page: int(r.page, 0, LIMITS.maxPages), tags: cleanTags(r.tags), favorite: r.favorite === true,
  }
}

export function cleanCollection(r: unknown): ReadingCollection | null {
  if (!isObj(r)) return null
  const b = base(r)
  const name = str(r.name, LIMITS.collection).trim()
  if (!b || !name) return null
  const bookIds = Array.isArray(r.bookIds) ? [...new Set(r.bookIds.map(id).filter((x): x is string => !!x))] : []
  return { ...b, name, description: str(r.description, LIMITS.collectionDesc), bookIds }
}

export function cleanReview(r: unknown): BookReview | null {
  if (!isObj(r)) return null
  const b = base(r)
  const bookId = id(r.bookId)
  if (!b || !bookId) return null
  return {
    ...b, bookId, liked: str(r.liked, LIMITS.review), learned: str(r.learned, LIMITS.review),
    recommend: oneOf(r.recommend, ['yes', 'no', 'maybe'] as const) ?? '', review: str(r.review, LIMITS.review),
  }
}

export function cleanRecommendation(r: unknown): Recommendation | null {
  if (!isObj(r)) return null
  const b = base(r)
  const title = str(r.title, LIMITS.title).trim()
  if (!b || !title) return null
  return {
    ...b, title, author: str(r.author, LIMITS.author).trim(), source: str(r.source, LIMITS.source).trim(),
    reason: str(r.reason, LIMITS.reason), priority: oneOf(r.priority, PRIORITIES) ?? 'medium', bookId: id(r.bookId) ?? '',
  }
}

export const isTime = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)

export function cleanReminder(r: unknown): ReadingReminder | null {
  if (!isObj(r)) return null
  const b = base(r)
  const kind = oneOf(r.kind, REMINDER_KINDS)
  if (!b || !kind || !isTime(r.time)) return null
  const days = Array.isArray(r.days) ? [...new Set(r.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort() as number[] : []
  return { ...b, kind, time: r.time, days: days.length ? days : [0, 1, 2, 3, 4, 5, 6], enabled: r.enabled === true, message: str(r.message, LIMITS.message) }
}

export function cleanCategory(r: unknown): Category | null {
  if (!isObj(r)) return null
  const b = base(r)
  const name = str(r.name, LIMITS.category).trim()
  if (!b || !name) return null
  return { ...b, name }
}

const cleaners: { [K in keyof AppData]: (r: unknown) => AppData[K][number] | null } = {
  books: cleanBook, progress: cleanProgress, sessions: cleanSession, goals: cleanGoal, notes: cleanNote,
  collections: cleanCollection, reviews: cleanReview, wishlist: cleanRecommendation, reminders: cleanReminder, categories: cleanCategory,
}

/** Validate every collection and repair relationships. */
export function sanitizeData(raw: unknown): { data: AppData; dropped: number } {
  const src = isObj(raw) ? raw : {}
  const out = emptyData()
  let dropped = 0
  for (const c of COLLECTIONS) {
    const list = Array.isArray(src[c]) ? (src[c] as unknown[]) : []
    const seen = new Set<string>()
    const clean: { id: string }[] = []
    for (const r of list) {
      const v = (cleaners[c] as (r: unknown) => { id: string } | null)(r)
      if (!v || seen.has(v.id)) {
        dropped++
        continue
      }
      seen.add(v.id)
      clean.push(v)
    }
    ;(out as unknown as Record<string, unknown>)[c] = clean
  }
  // Relationships
  const books = new Set(out.books.map((b) => b.id))
  const keep = <T extends { bookId: string }>(list: T[]) => {
    const kept = list.filter((x) => books.has(x.bookId))
    dropped += list.length - kept.length
    return kept
  }
  out.progress = keep(out.progress)
  out.sessions = keep(out.sessions)
  out.notes = keep(out.notes)
  out.reviews = keep(out.reviews)
  out.collections = out.collections.map((c) => ({ ...c, bookIds: c.bookIds.filter((b) => books.has(b)) }))
  out.wishlist = out.wishlist.map((w) => (w.bookId && !books.has(w.bookId) ? { ...w, bookId: '' } : w))
  return { data: out, dropped }
}
