// App state: loaded from IndexedDB once at start-up, kept in memory, and written
// through on every change (one IndexedDB transaction per user action).
// Preferences and the running session live in localStorage.
import { useSyncExternalStore } from 'react'
import { batch, emptyData, loadAll, replaceAll, type Op } from '../database/db'
import { ACTIVE_SESSION_KEY, cleanActive, cleanPrefs, DEFAULT_PREFS, PREFS_KEY, readJSON, writeJSON } from '../database/prefs'
import { cleanBook, cleanGoal, cleanNote, cleanRecommendation, cleanReminder, cleanTags, LIMITS, sanitizeData } from '../database/validate'
import type {
  ActiveSession, AppData, Book, BookReview, CoverRecord, ProgressEntry, ReadingCollection, ReadingGoal, ReadingNote,
  ReadingReminder, ReadingSession, ReadingStatus, Recommendation, UserPreferences,
} from '../types/models'
import { dayOf, todayISO } from '../utils/date'
import { DEFAULT_COLLECTIONS } from '../utils/labels'
import { modeOf } from '../utils/progress'
import { elapsedMs, MAX_SESSION_SEC, pauseTimer, resumeTimer } from '../utils/timer'
import { nowISO, uid } from '../utils/util'
import { forgetCover } from './covers'
import { toast } from './toast'

let data: AppData = emptyData()
let prefs: UserPreferences = DEFAULT_PREFS
let active: ActiveSession | null = null
let storageError = false
export let startupDropped = 0

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export async function initStore() {
  prefs = cleanPrefs(readJSON(PREFS_KEY))
  active = cleanActive(readJSON(ACTIVE_SESSION_KEY))
  const res = sanitizeData(await loadAll())
  data = res.data
  startupDropped = res.dropped
  if (active && !data.books.some((b) => b.id === active!.bookId)) setActive(null)
  if (!prefs.seeded) await seedDefaults()
  navigator.storage?.persist?.().catch(() => {})
}

/** Create the default collections once (only if the user has none yet). */
async function seedDefaults() {
  if (!data.collections.length) {
    const now = nowISO()
    const cols = DEFAULT_COLLECTIONS.map((name, i) => ({ id: uid() + i, name, description: '', bookIds: [], createdAt: now, updatedAt: now }))
    await commit([{ c: 'collections', put: cols }])
  }
  setPrefs({ seeded: true })
}

export const getData = () => data
export const getPrefs = () => prefs
export const getActive = () => active
export const useData = () => useSyncExternalStore(subscribe, () => data)
export const usePrefs = () => useSyncExternalStore(subscribe, () => prefs)
export const useActive = () => useSyncExternalStore(subscribe, () => active)
export const useStorageError = () => useSyncExternalStore(subscribe, () => storageError)

export function setPrefs(patch: Partial<UserPreferences>) {
  prefs = cleanPrefs({ ...prefs, ...patch })
  if (!writeJSON(PREFS_KEY, prefs)) toast('Could not save your settings to device storage.', 'error')
  emit()
}

function setActive(a: ActiveSession | null) {
  active = a
  writeJSON(ACTIVE_SESSION_KEY, a)
  emit()
}

/** Apply ops to memory immediately, then persist them as one transaction. */
function commit(ops: Op[], covers?: { put?: CoverRecord[]; del?: string[] }): Promise<boolean> {
  const next = { ...data }
  for (const o of ops) {
    const list = next[o.c] as { id: string }[]
    const del = new Set(o.del ?? [])
    const put = new Map(((o.put ?? []) as { id: string }[]).map((r) => [r.id, r]))
    const updated = list.filter((r) => !del.has(r.id)).map((r) => put.get(r.id) ?? r)
    for (const [id, r] of put) if (!list.some((x) => x.id === id)) updated.push(r)
    ;(next as Record<string, unknown>)[o.c] = updated
  }
  data = next
  emit()
  return batch(ops, covers).then(
    () => {
      if (storageError) {
        storageError = false
        emit()
      }
      return true
    },
    () => {
      storageError = true
      emit()
      toast('Could not save to device storage. Free up space, then export a backup in Settings.', 'error')
      return false
    },
  )
}

const stamp = <T extends object>(r: T & { id?: string; createdAt?: string }) => {
  const now = nowISO()
  return { ...r, id: r.id || uid(), createdAt: r.createdAt || now, updatedAt: now }
}

export const bookById = (id: string | undefined) => (id ? data.books.find((b) => b.id === id) : undefined)

// ---------- books ----------

export type BookInput = Omit<Book, 'id' | 'createdAt' | 'updatedAt' | 'coverId' | 'startedAt' | 'finishedAt' | 'lastActivityAt'> & { id?: string }

export function validateBook(b: Pick<Book, 'title' | 'pages' | 'currentPage' | 'durationMin' | 'currentMin' | 'year'>): string | null {
  if (!b.title.trim()) return 'Give the book a title.'
  if (b.title.length > LIMITS.title) return `Keep the title under ${LIMITS.title} characters.`
  if (b.pages !== null && (!Number.isInteger(b.pages) || b.pages < 1 || b.pages > LIMITS.maxPages)) return 'Total pages must be a whole number above 0.'
  if (b.pages !== null && b.currentPage > b.pages) return `The current page can't be more than ${b.pages}.`
  if (b.durationMin !== null && (!Number.isInteger(b.durationMin) || b.durationMin < 1)) return 'Length must be a whole number of minutes.'
  if (b.durationMin !== null && b.currentMin > b.durationMin) return 'The listening position is past the end.'
  if (b.year !== null && (b.year < 0 || b.year > new Date().getFullYear() + 5)) return 'Check the publication year.'
  return null
}

/**
 * Create or update a book. cover: a Blob to set, null to remove, undefined to keep.
 * Status changes made in the form keep the start/finish dates consistent.
 */
export async function saveBook(input: BookInput, cover?: Blob | null): Promise<Book | null> {
  if (validateBook(input)) return null
  const prev = bookById(input.id)
  const now = nowISO()
  let coverId = prev?.coverId ?? ''
  const coverOps: { put?: CoverRecord[]; del?: string[] } | undefined = cover === undefined ? undefined : { put: [], del: [] }
  if (cover !== undefined) {
    if (coverId) coverOps!.del!.push(coverId)
    if (coverId) forgetCover(coverId)
    coverId = ''
    if (cover) {
      coverId = uid()
      coverOps!.put!.push({ id: coverId, blob: cover, type: cover.type, updatedAt: now })
    }
  }
  let startedAt = prev?.startedAt ?? ''
  let finishedAt = prev?.finishedAt ?? ''
  if (input.status === 'reading' && !startedAt) startedAt = now
  if (input.status === 'completed' && !finishedAt) finishedAt = now
  if (input.status !== 'completed') finishedAt = ''
  let currentPage = input.currentPage
  let currentMin = input.currentMin
  if (input.status === 'completed' && prev?.status !== 'completed') {
    if (input.pages) currentPage = input.pages
    if (input.durationMin) currentMin = input.durationMin
  }
  const rec = cleanBook({
    ...prev, ...input, coverId, startedAt, finishedAt, currentPage, currentMin,
    id: prev?.id ?? uid(), createdAt: prev?.createdAt ?? now, updatedAt: now, lastActivityAt: prev?.lastActivityAt ?? '',
  })
  if (!rec) return null
  const ok = await commit([{ c: 'books', put: [rec] }], coverOps)
  return ok ? rec : null
}

/** Delete a book and everything that belongs to it (notes, sessions, progress, review, collection membership). */
export async function deleteBook(id: string): Promise<boolean> {
  const b = bookById(id)
  if (!b) return false
  if (active?.bookId === id) setActive(null)
  const of = <T extends { id: string; bookId: string }>(l: T[]) => l.filter((x) => x.bookId === id).map((x) => x.id)
  const cols = data.collections.filter((c) => c.bookIds.includes(id)).map((c) => ({ ...c, bookIds: c.bookIds.filter((x) => x !== id), updatedAt: nowISO() }))
  const wish = data.wishlist.filter((w) => w.bookId === id).map((w) => ({ ...w, bookId: '', updatedAt: nowISO() }))
  if (b.coverId) forgetCover(b.coverId)
  return commit(
    [
      { c: 'books', del: [id] },
      { c: 'notes', del: of(data.notes) },
      { c: 'sessions', del: of(data.sessions) },
      { c: 'progress', del: of(data.progress) },
      { c: 'reviews', del: of(data.reviews) },
      { c: 'collections', put: cols },
      { c: 'wishlist', put: wish },
    ],
    b.coverId ? { del: [b.coverId] } : undefined,
  )
}

function patchBook(id: string, patch: Partial<Book>) {
  const b = bookById(id)
  if (!b) return Promise.resolve(false)
  return commit([{ c: 'books', put: [{ ...b, ...patch, updatedAt: nowISO() }] }])
}

export const toggleBookFavorite = (id: string) => patchBook(id, { favorite: !bookById(id)?.favorite })
export const setRating = (id: string, rating: number) => patchBook(id, { rating: Math.max(0, Math.min(5, Math.round(rating))) })

/**
 * Change reading status. Marking a book Completed moves the position to the end;
 * when it was being read, the remaining pages are recorded as read today.
 */
export function setStatus(id: string, status: ReadingStatus) {
  const b = bookById(id)
  if (!b || b.status === status) return Promise.resolve(false)
  const now = nowISO()
  const next: Book = { ...b, status, updatedAt: now }
  const ops: Op[] = []
  if (status === 'reading' && !b.startedAt) next.startedAt = now
  if (status === 'completed') {
    next.finishedAt = now
    next.lastActivityAt = now
    const mode = modeOf(b)
    if (mode === 'pages' && b.pages) {
      if (b.status === 'reading' && b.currentPage < b.pages) ops.push({ c: 'progress', put: [progressEntry(b.id, 'page', b.currentPage, b.pages, '')] })
      next.currentPage = b.pages
    }
    if (mode === 'time' && b.durationMin) {
      if (b.status === 'reading' && b.currentMin < b.durationMin) ops.push({ c: 'progress', put: [progressEntry(b.id, 'minute', b.currentMin, b.durationMin, '')] })
      next.currentMin = b.durationMin
    }
  } else next.finishedAt = ''
  if (status === 'want') {
    next.currentPage = 0
    next.currentMin = 0
  }
  return commit([{ c: 'books', put: [next] }, ...ops])
}

function progressEntry(bookId: string, unit: 'page' | 'minute', from: number, to: number, sessionId: string, date = todayISO()): ProgressEntry {
  return stamp({ bookId, unit, from, to, date, sessionId }) as ProgressEntry
}

/**
 * Record a new reading position (page, or minute for audiobooks measured by time).
 * complete = true also marks the book Completed (the caller asks the user first).
 */
export async function updateProgress(bookId: string, value: number, opts: { complete?: boolean; sessionId?: string; date?: string } = {}): Promise<boolean> {
  const b = bookById(bookId)
  if (!b) return false
  const mode = modeOf(b)
  if (mode === 'manual') return false
  const unit = mode === 'time' ? 'minute' : 'page'
  const total = unit === 'page' ? b.pages! : b.durationMin!
  const to = Math.max(0, Math.min(total, Math.round(value)))
  const from = unit === 'page' ? b.currentPage : b.currentMin
  const now = nowISO()
  const next: Book = { ...b, updatedAt: now, lastActivityAt: now }
  if (unit === 'page') next.currentPage = to
  else next.currentMin = to
  if (b.status === 'want' || b.status === 'onhold' || b.status === 'abandoned' || (b.status === 'completed' && to < total)) {
    next.status = 'reading'
    next.finishedAt = ''
  }
  if (!next.startedAt) next.startedAt = now
  if (opts.complete && to >= total) {
    next.status = 'completed'
    next.finishedAt = now
  }
  const ops: Op[] = [{ c: 'books', put: [next] }]
  if (to !== from) ops.push({ c: 'progress', put: [progressEntry(bookId, unit, from, to, opts.sessionId ?? '', opts.date)] })
  return commit(ops)
}

export const deleteProgressEntry = (id: string) => commit([{ c: 'progress', del: [id] }])

// ---------- reading sessions ----------

/** Start a session. Refuses while another session is active, so sessions are never duplicated. */
export function startSession(bookId: string): ActiveSession | null {
  if (active) return null
  const b = bookById(bookId)
  if (!b) return null
  const mode = modeOf(b)
  const now = Date.now()
  setActive({
    id: uid(), bookId, startedAt: now, accumulatedMs: 0, runningSince: now,
    startPage: mode === 'pages' ? b.currentPage : null, startMin: mode === 'time' ? b.currentMin : null,
  })
  if (b.status !== 'reading' && b.status !== 'completed') setStatus(bookId, 'reading')
  return active
}

export function pauseSession() {
  if (active) setActive(pauseTimer(active))
}
export function resumeSession() {
  if (active) setActive(resumeTimer(active))
}
export function discardSession() {
  setActive(null)
}

/** Save the active session. endPos is the new page (or minute for timed audiobooks). */
export async function finishSession(input: { endPos: number | null; note: string; complete?: boolean }): Promise<ReadingSession | null> {
  const a = active
  if (!a) return null
  const b = bookById(a.bookId)
  if (!b) {
    setActive(null)
    return null
  }
  const now = Date.now()
  const durationSec = Math.min(MAX_SESSION_SEC, Math.round(elapsedMs(a, now) / 1000))
  const mode = modeOf(b)
  const startPos = mode === 'pages' ? a.startPage : mode === 'time' ? a.startMin : null
  const startedAt = new Date(a.startedAt).toISOString()
  const date = dayOf(startedAt)
  let endPage: number | null = null
  let pagesRead = 0
  if (mode === 'pages' && input.endPos !== null) {
    endPage = Math.max(0, Math.min(b.pages!, Math.round(input.endPos)))
    pagesRead = Math.max(0, endPage - (startPos ?? 0))
  }
  const rec: ReadingSession = {
    id: a.id, bookId: a.bookId, startedAt, endedAt: new Date(now).toISOString(), date, durationSec,
    startPage: mode === 'pages' ? startPos : null, endPage, pagesRead, note: input.note.slice(0, LIMITS.sessionNote),
    createdAt: startedAt, updatedAt: nowISO(),
  }
  // Prevent a double save (e.g. two taps) from creating two records.
  if (data.sessions.some((s) => s.id === rec.id)) {
    setActive(null)
    return data.sessions.find((s) => s.id === rec.id)!
  }
  setActive(null)
  const ok = await commit([{ c: 'sessions', put: [rec] }, { c: 'books', put: [{ ...b, lastActivityAt: rec.endedAt, updatedAt: rec.endedAt }] }])
  if (!ok) return null
  if (input.endPos !== null && mode !== 'manual') await updateProgress(b.id, input.endPos, { complete: input.complete, sessionId: rec.id, date })
  return rec
}

/** Add a session after the fact (e.g. reading done away from the phone). */
export async function logSession(input: { bookId: string; date: string; minutes: number; endPos: number | null; note: string; complete?: boolean }): Promise<ReadingSession | null> {
  const b = bookById(input.bookId)
  if (!b || input.minutes <= 0) return null
  const mode = modeOf(b)
  const start = new Date(+input.date.slice(0, 4), +input.date.slice(5, 7) - 1, +input.date.slice(8, 10), 12)
  const durationSec = Math.min(MAX_SESSION_SEC, Math.round(input.minutes * 60))
  const startPage = mode === 'pages' ? b.currentPage : null
  const endPage = mode === 'pages' && input.endPos !== null ? Math.min(b.pages!, Math.max(0, Math.round(input.endPos))) : null
  const rec = stamp({
    bookId: b.id, startedAt: start.toISOString(), endedAt: new Date(start.getTime() + durationSec * 1000).toISOString(), date: input.date,
    durationSec, startPage, endPage, pagesRead: endPage !== null && startPage !== null ? Math.max(0, endPage - startPage) : 0, note: input.note.slice(0, LIMITS.sessionNote),
  }) as ReadingSession
  const ok = await commit([{ c: 'sessions', put: [rec] }])
  if (!ok) return null
  if (input.endPos !== null && mode !== 'manual') await updateProgress(b.id, input.endPos, { complete: input.complete, sessionId: rec.id, date: input.date })
  return rec
}

export function updateSessionNote(id: string, note: string) {
  const s = data.sessions.find((x) => x.id === id)
  if (!s) return Promise.resolve(false)
  return commit([{ c: 'sessions', put: [{ ...s, note: note.slice(0, LIMITS.sessionNote), updatedAt: nowISO() }] }])
}

/** Delete a session and the pages it recorded (the book's position is left as it is). */
export function deleteSession(id: string) {
  const linked = data.progress.filter((p) => p.sessionId === id).map((p) => p.id)
  return commit([{ c: 'sessions', del: [id] }, { c: 'progress', del: linked }])
}

// ---------- goals ----------

export type GoalInput = Omit<ReadingGoal, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }

export function validateGoal(g: GoalInput): string | null {
  if (!Number.isInteger(g.target) || g.target < 1) return 'Set a target of at least 1.'
  if (g.period === 'range') {
    if (!g.startDate || !g.endDate) return 'Choose a start and end date.'
    if (g.endDate < g.startDate) return 'The end date is before the start date.'
  }
  if (g.metric === 'custom' && !g.title.trim()) return 'Describe your custom goal.'
  return null
}

export function saveGoal(g: GoalInput) {
  if (validateGoal(g)) return Promise.resolve(false)
  const prev = g.id ? data.goals.find((x) => x.id === g.id) : undefined
  const rec = cleanGoal(stamp({ ...prev, ...g, createdAt: prev?.createdAt }))
  if (!rec) return Promise.resolve(false)
  return commit([{ c: 'goals', put: [rec] }])
}
export function setGoalPaused(id: string, paused: boolean) {
  const g = data.goals.find((x) => x.id === id)
  return g ? commit([{ c: 'goals', put: [{ ...g, paused, updatedAt: nowISO() }] }]) : Promise.resolve(false)
}
export function adjustGoalManual(id: string, delta: number) {
  const g = data.goals.find((x) => x.id === id)
  if (!g) return Promise.resolve(false)
  return commit([{ c: 'goals', put: [{ ...g, manualProgress: Math.max(0, g.manualProgress + delta), updatedAt: nowISO() }] }])
}
export const deleteGoal = (id: string) => commit([{ c: 'goals', del: [id] }])
export const restoreGoal = (g: ReadingGoal) => commit([{ c: 'goals', put: [g] }])

// ---------- notes ----------

export type NoteInput = Pick<ReadingNote, 'bookId' | 'type' | 'title' | 'content' | 'page' | 'tags'> & { id?: string; favorite?: boolean }

export function validateNote(n: NoteInput): string | null {
  if (!n.bookId || !bookById(n.bookId)) return 'Choose a book for this note.'
  if (!n.content.trim() && !n.title.trim()) return n.type === 'quote' ? 'Add the quote text.' : 'Write something before saving.'
  if (n.page !== null && (!Number.isInteger(n.page) || n.page < 0)) return 'The page must be a whole number.'
  return null
}

export async function saveNote(n: NoteInput): Promise<ReadingNote | null> {
  if (validateNote(n)) return null
  const prev = n.id ? data.notes.find((x) => x.id === n.id) : undefined
  const rec = cleanNote(stamp({ ...prev, ...n, tags: cleanTags(n.tags), favorite: n.favorite ?? prev?.favorite ?? false, createdAt: prev?.createdAt }))
  if (!rec) return null
  return (await commit([{ c: 'notes', put: [rec] }])) ? rec : null
}
export function toggleNoteFavorite(id: string) {
  const n = data.notes.find((x) => x.id === id)
  return n ? commit([{ c: 'notes', put: [{ ...n, favorite: !n.favorite, updatedAt: nowISO() }] }]) : Promise.resolve(false)
}
export const deleteNote = (id: string) => commit([{ c: 'notes', del: [id] }])
export const restoreNote = (n: ReadingNote) => commit([{ c: 'notes', put: [n] }])

// ---------- collections ----------

export function saveCollection(c: { id?: string; name: string; description: string }): Promise<ReadingCollection | null> {
  const name = c.name.trim().slice(0, LIMITS.collection)
  if (!name) return Promise.resolve(null)
  const prev = c.id ? data.collections.find((x) => x.id === c.id) : undefined
  const rec = stamp({ bookIds: [], ...prev, name, description: c.description.slice(0, LIMITS.collectionDesc), createdAt: prev?.createdAt }) as ReadingCollection
  return commit([{ c: 'collections', put: [rec] }]).then((ok) => (ok ? rec : null))
}
export const collectionNameTaken = (name: string, exceptId?: string) =>
  data.collections.some((c) => c.id !== exceptId && c.name.trim().toLowerCase() === name.trim().toLowerCase())
export const deleteCollection = (id: string) => commit([{ c: 'collections', del: [id] }])
export const restoreCollection = (c: ReadingCollection) => commit([{ c: 'collections', put: [c] }])

export function setInCollection(collectionId: string, bookId: string, inside: boolean) {
  const c = data.collections.find((x) => x.id === collectionId)
  if (!c) return Promise.resolve(false)
  const has = c.bookIds.includes(bookId)
  if (has === inside) return Promise.resolve(true)
  const bookIds = inside ? [...c.bookIds, bookId] : c.bookIds.filter((b) => b !== bookId)
  return commit([{ c: 'collections', put: [{ ...c, bookIds, updatedAt: nowISO() }] }])
}

export function addBooksToCollection(collectionId: string, bookIds: string[]) {
  const c = data.collections.find((x) => x.id === collectionId)
  if (!c) return Promise.resolve(false)
  return commit([{ c: 'collections', put: [{ ...c, bookIds: [...new Set([...c.bookIds, ...bookIds])], updatedAt: nowISO() }] }])
}

// ---------- reviews ----------

export function saveReview(r: Pick<BookReview, 'bookId' | 'liked' | 'learned' | 'recommend' | 'review'>) {
  const prev = data.reviews.find((x) => x.bookId === r.bookId)
  const rec = stamp({ ...prev, ...r, createdAt: prev?.createdAt }) as BookReview
  return commit([{ c: 'reviews', put: [rec] }])
}
export const deleteReview = (bookId: string) => commit([{ c: 'reviews', del: data.reviews.filter((r) => r.bookId === bookId).map((r) => r.id) }])

// ---------- wishlist ----------

export function saveRecommendation(w: Pick<Recommendation, 'title' | 'author' | 'source' | 'reason' | 'priority'> & { id?: string }) {
  const prev = w.id ? data.wishlist.find((x) => x.id === w.id) : undefined
  const rec = cleanRecommendation(stamp({ bookId: '', ...prev, ...w, createdAt: prev?.createdAt }))
  if (!rec) return Promise.resolve(false)
  return commit([{ c: 'wishlist', put: [rec] }])
}
export const deleteRecommendation = (id: string) => commit([{ c: 'wishlist', del: [id] }])
export const restoreRecommendation = (w: Recommendation) => commit([{ c: 'wishlist', put: [w] }])

/** Add a wishlist entry to the library as Want to Read, and link the two. */
export async function moveToLibrary(id: string): Promise<Book | null> {
  const w = data.wishlist.find((x) => x.id === id)
  if (!w) return null
  const now = nowISO()
  const book = cleanBook({
    id: uid(), createdAt: now, updatedAt: now, title: w.title, author: w.author, format: 'physical', status: 'want',
    notes: [w.source && `Recommended by: ${w.source}`, w.reason && `Why: ${w.reason}`].filter(Boolean).join('\n'),
  })!
  const ops: Op[] = [{ c: 'books', put: [book] }, { c: 'wishlist', put: [{ ...w, bookId: book.id, updatedAt: now }] }]
  const rec = data.collections.find((c) => c.name.toLowerCase() === 'recommended by others')
  if (rec && w.source) ops.push({ c: 'collections', put: [{ ...rec, bookIds: [...rec.bookIds, book.id], updatedAt: now }] })
  return (await commit(ops)) ? book : null
}

// ---------- reminders ----------

export function saveReminder(r: Pick<ReadingReminder, 'kind' | 'time' | 'days' | 'enabled' | 'message'> & { id?: string }) {
  const prev = r.id ? data.reminders.find((x) => x.id === r.id) : undefined
  const rec = cleanReminder(stamp({ ...prev, ...r, createdAt: prev?.createdAt }))
  if (!rec) return Promise.resolve(null)
  return commit([{ c: 'reminders', put: [rec] }]).then((ok) => (ok ? rec : null))
}
export const deleteReminder = (id: string) => commit([{ c: 'reminders', del: [id] }])

// ---------- categories ----------

export function addCategory(name: string) {
  const n = name.trim().slice(0, LIMITS.category)
  if (!n || data.categories.some((c) => c.name.toLowerCase() === n.toLowerCase())) return Promise.resolve(false)
  return commit([{ c: 'categories', put: [stamp({ name: n })] }])
}

/** Rename a custom category and update every book that uses it. */
export function renameCategory(id: string, name: string) {
  const c = data.categories.find((x) => x.id === id)
  const n = name.trim().slice(0, LIMITS.category)
  if (!c || !n) return Promise.resolve(false)
  const books = data.books.filter((b) => b.category === c.name).map((b) => ({ ...b, category: n, updatedAt: nowISO() }))
  return commit([{ c: 'categories', put: [{ ...c, name: n, updatedAt: nowISO() }] }, { c: 'books', put: books }])
}

/** Delete a custom category. Books keep their category text. */
export const deleteCategory = (id: string) => commit([{ c: 'categories', del: [id] }])

// ---------- whole-database operations ----------

export async function replaceData(next: AppData, covers?: CoverRecord[]): Promise<boolean> {
  const prev = data
  data = next
  emit()
  try {
    await replaceAll(next, covers)
    return true
  } catch {
    data = prev
    emit()
    return false
  }
}

/** Erase every record, cover and preference. */
export async function clearAllData(): Promise<boolean> {
  const ok = await replaceData(emptyData(), [])
  if (!ok) return false
  for (const k of Object.keys(localStorage)) if (k.startsWith('brm:')) localStorage.removeItem(k)
  prefs = { ...DEFAULT_PREFS }
  active = null
  emit()
  return true
}
