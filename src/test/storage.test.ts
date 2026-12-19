// @vitest-environment happy-dom
import 'fake-indexeddb/auto'
import { Blob as NodeBlob } from 'node:buffer'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { buildBackup, parseBackup } from '../database/backup'
import { DB_NAME, emptyData, getAllCovers } from '../database/db'
import { sanitizeData } from '../database/validate'
import type { BookInput } from '../services/store'

async function fresh() {
  vi.resetModules()
  const store = await import('../services/store')
  await store.initStore()
  return store
}
async function restart() {
  ;(await import('../database/db')).closeDB()
  return fresh()
}
const input = (p: Partial<BookInput> = {}): BookInput => ({
  title: 'Atomic Habits', author: 'James Clear', category: '', pages: 320, publisher: '', year: null, isbn: '', format: 'physical', status: 'want',
  rating: 0, description: '', notes: '', favorite: false, currentPage: 0, durationMin: null, currentMin: 0, progressMode: 'pages', ...p,
})

beforeEach(async () => {
  ;(await import('../database/db')).closeDB()
  await new Promise<void>((res) => {
    const r = indexedDB.deleteDatabase(DB_NAME)
    r.onsuccess = r.onerror = r.onblocked = () => res()
  })
  localStorage.clear()
})

describe('books', () => {
  it('creates, edits, persists after restart and deletes', async () => {
    let s = await fresh()
    expect(s.validateBook(input({ title: ' ' }))).toMatch(/title/)
    expect(s.validateBook(input({ pages: 100, currentPage: 101 }))).not.toBeNull()
    const b = (await s.saveBook(input()))!
    expect(b.id).toBeTruthy()
    await s.saveBook(input({ id: b.id, title: 'Atomic Habits (2nd)', status: 'reading', currentPage: 12 }))
    s = await restart()
    const got = s.getData().books
    expect(got).toHaveLength(1)
    expect(got[0]).toMatchObject({ title: 'Atomic Habits (2nd)', status: 'reading', currentPage: 12, createdAt: b.createdAt })
    expect(got[0].startedAt).toBeTruthy()
    await s.deleteBook(b.id)
    s = await restart()
    expect(s.getData().books).toHaveLength(0)
  })

  it('stores cover images as Blobs in IndexedDB and removes them with the book', async () => {
    let s = await fresh()
    const blob = new NodeBlob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' })
    const b = (await s.saveBook(input(), blob as unknown as Blob))!
    expect(b.coverId).toBeTruthy()
    expect(localStorage.getItem('brm:prefs') ?? '').not.toContain('base64')
    s = await restart()
    const covers = await getAllCovers()
    expect(covers.map((c) => c.id)).toEqual([b.coverId])
    expect(covers[0].blob.size).toBe(3)
    await s.deleteBook(b.id)
    expect(await getAllCovers()).toHaveLength(0)
  })

  it('deleting a book removes its notes, sessions and progress, and collection membership', async () => {
    const s = await fresh()
    const b = (await s.saveBook(input({ status: 'reading' })))!
    const other = (await s.saveBook(input({ title: 'Other' })))!
    await s.updateProgress(b.id, 40)
    await s.saveNote({ bookId: b.id, type: 'note', title: 'Small improvements', content: 'x', page: 45, tags: ['Habits'] })
    await s.saveNote({ bookId: other.id, type: 'quote', title: '', content: 'q', page: null, tags: [] })
    const col = s.getData().collections[0]
    await s.setInCollection(col.id, b.id, true)
    await s.setInCollection(col.id, other.id, true)
    await s.deleteBook(b.id)
    const d = s.getData()
    expect(d.notes.map((n) => n.bookId)).toEqual([other.id])
    expect(d.progress).toHaveLength(0)
    expect(d.collections.find((c) => c.id === col.id)!.bookIds).toEqual([other.id])
  })
})

describe('progress', () => {
  it('records history, moves status to reading and completes with confirmation', async () => {
    const s = await fresh()
    const b = (await s.saveBook(input()))!
    await s.updateProgress(b.id, 145)
    let cur = s.bookById(b.id)!
    expect(cur).toMatchObject({ currentPage: 145, status: 'reading' })
    await s.updateProgress(b.id, 320)
    expect(s.bookById(b.id)!.status).toBe('reading') // not confirmed
    await s.updateProgress(b.id, 320, { complete: true })
    cur = s.bookById(b.id)!
    expect(cur.status).toBe('completed')
    expect(cur.finishedAt).toBeTruthy()
    expect(s.getData().progress.map((p) => [p.from, p.to])).toEqual([[0, 145], [145, 320]])
  })
})

describe('reading sessions', () => {
  it('prevents duplicate sessions, survives restart and records duration and pages', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-16T08:00:00Z'))
    let s = await fresh()
    const b = (await s.saveBook(input({ status: 'reading', currentPage: 100 })))!
    expect(s.startSession(b.id)).not.toBeNull()
    expect(s.startSession(b.id)).toBeNull()
    vi.setSystemTime(new Date('2026-12-16T08:10:00Z'))
    s.pauseSession()
    vi.setSystemTime(new Date('2026-12-16T09:00:00Z'))
    s = await restart() // app killed while paused
    expect(s.getActive()).not.toBeNull()
    s.resumeSession()
    vi.setSystemTime(new Date('2026-12-16T09:15:00Z'))
    const rec = (await s.finishSession({ endPos: 118, note: 'Good chapter' }))!
    expect(rec).toMatchObject({ durationSec: 25 * 60, startPage: 100, endPage: 118, pagesRead: 18, note: 'Good chapter' })
    expect(s.getActive()).toBeNull()
    expect(s.bookById(b.id)!.currentPage).toBe(118)
    expect(s.getData().progress.find((p) => p.sessionId === rec.id)).toMatchObject({ from: 100, to: 118 })
    await s.deleteSession(rec.id)
    expect(s.getData().progress).toHaveLength(0)
    vi.useRealTimers()
  })
})

describe('collections and notes', () => {
  it('seeds default collections once and never duplicates book records', async () => {
    let s = await fresh()
    const n = s.getData().collections.length
    expect(n).toBe(7)
    const b = (await s.saveBook(input()))!
    const [c1, c2] = s.getData().collections
    await s.setInCollection(c1.id, b.id, true)
    await s.setInCollection(c1.id, b.id, true)
    await s.addBooksToCollection(c2.id, [b.id, b.id])
    s = await restart()
    expect(s.getData().books).toHaveLength(1)
    expect(s.getData().collections).toHaveLength(n)
    expect(s.getData().collections.find((c) => c.id === c1.id)!.bookIds).toEqual([b.id])
    expect(s.getData().collections.find((c) => c.id === c2.id)!.bookIds).toEqual([b.id])
    expect(s.collectionNameTaken('fiction')).toBe(true)
  })
  it('validates notes and links them to a book', async () => {
    const s = await fresh()
    expect(s.validateNote({ bookId: 'nope', type: 'note', title: '', content: 'x', page: null, tags: [] })).toMatch(/book/)
    const b = (await s.saveBook(input()))!
    const n = (await s.saveNote({ bookId: b.id, type: 'quote', title: '', content: 'Habits are compound interest.', page: 16, tags: ['#Habits', 'habits'] }))!
    expect(n.tags).toEqual(['habits'])
    await s.toggleNoteFavorite(n.id)
    expect(s.getData().notes[0].favorite).toBe(true)
  })
})

describe('backup', () => {
  it('round-trips everything including covers, and rejects foreign files', async () => {
    const s = await fresh()
    const b = (await s.saveBook(input({ status: 'reading' }), new NodeBlob([new Uint8Array([9, 9])], { type: 'image/jpeg' }) as unknown as Blob))!
    await s.updateProgress(b.id, 30)
    await s.saveNote({ bookId: b.id, type: 'note', title: 't', content: 'c', page: 1, tags: [] })
    await s.saveGoal({ title: '', metric: 'books', period: 'year', target: 12, startDate: '', endDate: '', unitLabel: '', manualProgress: 0, paused: false })
    const file = await buildBackup(s.getData(), s.getPrefs(), await getAllCovers())
    const parsed = parseBackup(JSON.stringify(file))
    if (!parsed.ok) throw new Error(parsed.error)
    expect(parsed.counts).toMatchObject({ books: 1, progress: 1, notes: 1, goals: 1, collections: 7, covers: 1 })
    expect(parsed.covers[0].blob.size).toBe(2)
    await s.clearAllData()
    expect(s.getData().books).toHaveLength(0)
    await s.replaceData(parsed.data, parsed.covers)
    const s2 = await restart()
    expect(s2.getData().books[0].currentPage).toBe(30)
    expect(await getAllCovers()).toHaveLength(1)
    expect(parseBackup('{"app":"other"}').ok).toBe(false)
    expect(parseBackup('not json').ok).toBe(false)
    expect(parseBackup(JSON.stringify({ ...file, backupVersion: 99 })).ok).toBe(false)
  })
  it('drops records that point at missing books', () => {
    const T = '2026-12-01T10:00:00Z'
    const { data, dropped } = sanitizeData({
      books: [{ id: 'b', createdAt: T, title: 'Ok' }, { id: 'x', createdAt: T, title: '' }],
      notes: [{ id: 'n1', createdAt: T, bookId: 'b', content: 'hi' }, { id: 'n2', createdAt: T, bookId: 'gone', content: 'hi' }],
      collections: [{ id: 'c', createdAt: T, name: 'L', bookIds: ['b', 'gone', 'b'] }],
    })
    expect(data.books.map((b) => b.id)).toEqual(['b'])
    expect(data.notes.map((n) => n.id)).toEqual(['n1'])
    expect(data.collections[0].bookIds).toEqual(['b'])
    expect(dropped).toBe(2)
    expect(sanitizeData(null).data).toEqual(emptyData())
  })
})

describe('migrations', () => {
  it('upgrades a version-1 database without losing data', async () => {
    const { migrations } = await import('../database/db')
    await new Promise<void>((res, rej) => {
      const r = indexedDB.open(DB_NAME, 1)
      r.onupgradeneeded = () => migrations[0](r.result, r.transaction!)
      r.onsuccess = () => {
        const db = r.result
        const tx = db.transaction('books', 'readwrite')
        tx.objectStore('books').put({ id: 'old', createdAt: '2026-01-01T00:00:00Z', title: 'From v1', status: 'reading', pages: 100, currentPage: 5 })
        tx.oncomplete = () => (db.close(), res())
      }
      r.onerror = () => rej(r.error)
    })
    const s = await fresh()
    expect(s.getData().books[0]).toMatchObject({ id: 'old', title: 'From v1', currentPage: 5, format: 'physical' })
    const db = await (await import('../database/db')).openDB()
    expect(db.version).toBe(2)
    expect([...db.transaction('notes').objectStore('notes').indexNames]).toContain('bookId')
  })
})
