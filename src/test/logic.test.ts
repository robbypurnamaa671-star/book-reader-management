import { describe, expect, it } from 'vitest'
import { emptyData } from '../database/db'
import type { AppData, Book, ProgressEntry, ReadingGoal, ReadingSession } from '../types/models'
import { booksCSV, csvCell } from '../utils/csv'
import { goalProgress, goalWindow } from '../utils/goals'
import { bookProgress, modeOf, pctOf, reachesEnd, validatePosition } from '../utils/progress'
import { booksCompletedPerMonth, minutesPerWeek, pagesPerMonth, readingDaysInRow, topGenres, totals, yearSummary } from '../utils/stats'
import { elapsedMs, pauseTimer, resumeTimer } from '../utils/timer'
import { filterBooks } from '../features/library/LibraryScreen'

const T = '2026-12-01T10:00:00.000Z'
const book = (p: Partial<Book> = {}): Book => ({
  id: 'b1', createdAt: T, updatedAt: T, title: 'Atomic Habits', author: 'James Clear', coverId: '', category: 'Personal Development', pages: 320,
  publisher: '', year: null, isbn: '', format: 'physical', status: 'reading', rating: 0, description: '', notes: '', favorite: false,
  currentPage: 145, durationMin: null, currentMin: 0, progressMode: 'pages', startedAt: T, finishedAt: '', lastActivityAt: '', ...p,
})
const entry = (p: Partial<ProgressEntry>): ProgressEntry => ({ id: Math.random().toString(36).slice(2), createdAt: T, updatedAt: T, bookId: 'b1', unit: 'page', from: 0, to: 10, date: '2026-12-01', sessionId: '', ...p })
const session = (p: Partial<ReadingSession>): ReadingSession => ({
  id: Math.random().toString(36).slice(2), createdAt: T, updatedAt: T, bookId: 'b1', startedAt: T, endedAt: T, date: '2026-12-01', durationSec: 1500, startPage: null, endPage: null, pagesRead: 0, note: '', ...p,
})
const goal = (p: Partial<ReadingGoal>): ReadingGoal => ({ id: 'g', createdAt: T, updatedAt: T, title: '', metric: 'books', period: 'year', target: 12, startDate: '', endDate: '', unitLabel: '', manualProgress: 0, paused: false, ...p })
const withData = (p: Partial<AppData>): AppData => ({ ...emptyData(), ...p })

describe('reading progress', () => {
  it('matches the spec example: page 145 of 320 is 45 %, 175 left', () => {
    const p = bookProgress(book())
    expect(p).toMatchObject({ mode: 'pages', pct: 45, current: 145, total: 320, remaining: 175 })
  })
  it('never shows 100 % before the last page, and 100 % when completed', () => {
    expect(pctOf(319, 320)).toBe(99)
    expect(pctOf(320, 320)).toBe(100)
    expect(bookProgress(book({ status: 'completed', currentPage: 10 })).pct).toBe(100)
  })
  it('uses time for audiobooks, and status-only tracking when totals are missing', () => {
    expect(bookProgress(book({ format: 'audiobook', progressMode: 'time', durationMin: 600, currentMin: 150 }))).toMatchObject({ mode: 'time', pct: 25, unit: 'minute', remaining: 450 })
    expect(modeOf(book({ format: 'audiobook', progressMode: 'time', durationMin: null }))).toBe('manual')
    expect(bookProgress(book({ pages: null })).pct).toBeNull()
    expect(bookProgress(book({ format: 'epub', progressMode: 'manual' })).mode).toBe('manual')
  })
  it('validates positions', () => {
    expect(validatePosition(321, 320, 'page')).toMatch(/320 pages/)
    expect(validatePosition(-1, 320, 'page')).not.toBeNull()
    expect(validatePosition(1.5, 320, 'page')).not.toBeNull()
    expect(validatePosition(320, 320, 'page')).toBeNull()
    expect(reachesEnd(320, 320)).toBe(true)
    expect(reachesEnd(319, 320)).toBe(false)
  })
})

describe('session timer', () => {
  it('counts wall-clock time and excludes paused time', () => {
    let a = { id: 's', bookId: 'b', startedAt: 0, accumulatedMs: 0, runningSince: 1000, startPage: 0, startMin: null }
    expect(elapsedMs(a, 61_000)).toBe(60_000)
    a = pauseTimer(a, 61_000)
    expect(elapsedMs(a, 500_000)).toBe(60_000)
    a = resumeTimer(a, 500_000)
    expect(elapsedMs(a, 530_000)).toBe(90_000)
    expect(pauseTimer(pauseTimer(a, 530_000), 999_999).accumulatedMs).toBe(90_000)
  })
})

describe('goals', () => {
  const data = withData({
    books: [book({ id: 'x', status: 'completed', finishedAt: '2026-03-10T12:00:00Z' }), book({ id: 'y', status: 'completed', finishedAt: '2025-03-10T12:00:00Z' }), book()],
    progress: [entry({ date: '2026-12-16', from: 100, to: 120 }), entry({ date: '2026-12-16', from: 120, to: 125 }), entry({ date: '2026-12-15', from: 50, to: 100 }), entry({ date: '2026-12-16', from: 130, to: 125 })],
    sessions: [session({ date: '2026-12-16', durationSec: 1800 }), session({ date: '2026-12-14', durationSec: 600 })],
  })
  it('windows', () => {
    expect(goalWindow(goal({ period: 'week' }), '2026-12-16')).toEqual({ start: '2026-12-14', end: '2026-12-20' })
    expect(goalWindow(goal({ period: 'month' }), '2026-02-10')).toEqual({ start: '2026-02-01', end: '2026-02-28' })
  })
  it('books per year counts only books finished this year', () => {
    expect(goalProgress(goal({}), data, '2026-12-16')).toMatchObject({ current: 1, remaining: 11, pct: 8, done: false, daysLeft: 16 })
  })
  it('pages per day ignores backwards moves', () => {
    expect(goalProgress(goal({ metric: 'pages', period: 'day', target: 20 }), data, '2026-12-16')).toMatchObject({ current: 25, done: true, pct: 100, remaining: 0 })
  })
  it('minutes per week and custom goals', () => {
    expect(goalProgress(goal({ metric: 'minutes', period: 'week', target: 60 }), data, '2026-12-16').current).toBe(40)
    expect(goalProgress(goal({ metric: 'custom', period: 'range', startDate: '2026-12-01', endDate: '2026-12-31', target: 4, manualProgress: 3 }), data, '2026-12-16')).toMatchObject({ current: 3, pct: 75 })
  })
})

describe('statistics', () => {
  const data = withData({
    books: [
      book({ id: 'a', status: 'completed', finishedAt: '2026-11-05T12:00:00Z', category: 'Fiction' }),
      book({ id: 'b', status: 'completed', finishedAt: '2026-12-05T12:00:00Z', category: 'Fiction' }),
      book({ id: 'c', status: 'reading', category: 'History' }),
      book({ id: 'd', status: 'want', category: 'Poetry' }),
    ],
    progress: [entry({ date: '2026-12-15', from: 0, to: 40 }), entry({ date: '2026-11-02', from: 40, to: 70 })],
    sessions: [session({ date: '2026-12-15', durationSec: 3600 }), session({ date: '2026-12-16', durationSec: 1200 })],
  })
  it('totals come from stored records only', () => {
    expect(totals(data)).toMatchObject({ books: 4, completed: 2, reading: 1, want: 1, pages: 70, minutes: 80, sessions: 2, avgSessionMin: 40 })
    expect(totals(emptyData())).toMatchObject({ books: 0, pages: 0, minutes: 0, avgSessionMin: 0 })
  })
  it('monthly and weekly charts', () => {
    const c = booksCompletedPerMonth(data, 12, '2026-12-16')
    expect(c).toHaveLength(12)
    expect(c.slice(-2).map((x) => x.value)).toEqual([1, 1])
    expect(pagesPerMonth(data, 2, '2026-12-16').map((x) => x.value)).toEqual([30, 40])
    expect(minutesPerWeek(data, 2, '2026-12-16').map((x) => x.value)).toEqual([0, 80])
  })
  it('genres exclude unread books; year summary; reading days in a row', () => {
    expect(topGenres(data)).toEqual([{ name: 'Fiction', count: 2 }, { name: 'History', count: 1 }])
    expect(yearSummary(data, '2026')).toMatchObject({ completed: 2, pages: 70, sessions: 2 })
    expect(readingDaysInRow(data, '2026-12-16')).toBe(2)
    expect(readingDaysInRow(data, '2026-12-18')).toBe(0)
  })
})

describe('library filtering and CSV', () => {
  const books = [
    book({ id: '1', title: 'Dune', author: 'Frank Herbert', status: 'completed', format: 'epub', category: 'Fiction', createdAt: '2026-01-01T00:00:00Z' }),
    book({ id: '2', title: 'atomic habits', author: 'James Clear', favorite: true, createdAt: '2026-02-01T00:00:00Z' }),
    book({ id: '3', title: 'Sapiens', author: 'Yuval Noah Harari', status: 'want', format: 'audiobook', category: 'History', createdAt: '2026-03-01T00:00:00Z', currentPage: 0 }),
  ]
  const f = { q: '', status: 'all' as const, category: '', format: 'all' as const, favorites: false }
  it('searches title and author, filters and sorts', () => {
    expect(filterBooks(books, { ...f, q: 'herbert' }, 'title').map((b) => b.id)).toEqual(['1'])
    expect(filterBooks(books, { ...f, q: 'ATOMIC' }, 'title').map((b) => b.id)).toEqual(['2'])
    expect(filterBooks(books, f, 'title').map((b) => b.id)).toEqual(['2', '1', '3'])
    expect(filterBooks(books, f, 'recent').map((b) => b.id)).toEqual(['3', '2', '1'])
    expect(filterBooks(books, { ...f, format: 'audiobook' }, 'title').map((b) => b.id)).toEqual(['3'])
    expect(filterBooks(books, { ...f, favorites: true }, 'title').map((b) => b.id)).toEqual(['2'])
    expect(filterBooks(books, { ...f, category: 'Fiction' }, 'title').map((b) => b.id)).toEqual(['1'])
    expect(filterBooks(books, f, 'progress')[0].id).toBe('1')
  })
  it('quotes CSV safely', () => {
    expect(csvCell('a,b')).toBe('"a,b"')
    expect(csvCell('say "hi"')).toBe('"say ""hi"""')
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)")
    const csv = booksCSV(withData({ books, collections: [{ id: 'c', createdAt: T, updatedAt: T, name: 'Sci-fi', description: '', bookIds: ['1'] }] }))
    expect(csv.split('\r\n')[0]).toContain('Title,Author')
    expect(csv).toContain('Dune,Frank Herbert,Fiction,EPUB,Completed,100')
    expect(csv).toContain('Sci-fi')
  })
})
