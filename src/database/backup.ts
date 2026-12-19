// JSON backup export and import. Cover images travel inside the backup as
// base64 data URLs (they were downscaled when added, so they stay small); on
// restore they are turned back into Blobs and stored in IndexedDB.
import { COLLECTIONS, type AppData, type CoverRecord, type UserPreferences } from '../types/models'
import { cleanPrefs } from './prefs'
import { sanitizeData } from './validate'

export const BACKUP_APP = 'book-reader-management'
export const BACKUP_VERSION = 1
const MAX_COVER_CHARS = 4_000_000

export interface BackupFile {
  app: typeof BACKUP_APP
  backupVersion: number
  exportedAt: string
  data: AppData
  preferences: Partial<UserPreferences>
  /** coverId -> data URL */
  covers: Record<string, string>
}

export async function blobToDataURL(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return `data:${blob.type || 'image/jpeg'};base64,${btoa(bin)}`
}

export function dataURLToBlob(url: string): Blob | null {
  const m = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(url)
  if (!m) return null
  try {
    const bin = atob(m[2])
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    return new Blob([bytes], { type: m[1] })
  } catch {
    return null
  }
}

export async function buildBackup(data: AppData, prefs: UserPreferences, covers: CoverRecord[], now = new Date()): Promise<BackupFile> {
  const used = new Set(data.books.map((b) => b.coverId).filter(Boolean))
  const out: Record<string, string> = {}
  for (const c of covers) if (used.has(c.id)) out[c.id] = await blobToDataURL(c.blob)
  // Name and display choices travel with the backup; the onboarding flag does not.
  const { readerName, theme, fontSize, reducedMotion, libraryView, librarySort } = prefs
  return {
    app: BACKUP_APP, backupVersion: BACKUP_VERSION, exportedAt: now.toISOString(), data,
    preferences: { readerName, theme, fontSize, reducedMotion, libraryView, librarySort }, covers: out,
  }
}

export function stamp(now = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`
}

export const backupFilename = (now = new Date()) => `book-reader-backup-${stamp(now)}.json`

/** Older backup formats are upgraded here, one version at a time. */
const backupMigrations: Record<number, (b: Record<string, unknown>) => Record<string, unknown>> = {}

export type ParsedBackup =
  | { ok: true; data: AppData; preferences: Partial<UserPreferences>; covers: CoverRecord[]; exportedAt: string; dropped: number; counts: Record<string, number> }
  | { ok: false; error: string }

export function parseBackup(text: string): ParsedBackup {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'This file is not valid JSON.' }
  }
  if (!raw || typeof raw !== 'object' || (raw as Record<string, unknown>).app !== BACKUP_APP) return { ok: false, error: 'This is not a Book Reader Management backup file.' }
  let b = raw as Record<string, unknown>
  let v = Number(b.backupVersion)
  if (!Number.isInteger(v) || v < 1) return { ok: false, error: 'The backup version is missing or invalid.' }
  if (v > BACKUP_VERSION) return { ok: false, error: 'This backup was made by a newer version of the app. Update the app, then try again.' }
  while (v < BACKUP_VERSION) {
    b = backupMigrations[v](b)
    v++
  }
  if (!b.data || typeof b.data !== 'object') return { ok: false, error: 'The backup contains no data.' }
  const { data, dropped } = sanitizeData(b.data)
  // Covers: keep only valid images that a book points at.
  const rawCovers = b.covers && typeof b.covers === 'object' ? (b.covers as Record<string, unknown>) : {}
  const covers: CoverRecord[] = []
  const now = new Date().toISOString()
  const ids = new Set<string>()
  data.books = data.books.map((book) => {
    if (!book.coverId) return book
    const url = rawCovers[book.coverId]
    const blob = typeof url === 'string' && url.length < MAX_COVER_CHARS ? dataURLToBlob(url) : null
    if (!blob) return { ...book, coverId: '' }
    if (!ids.has(book.coverId)) {
      ids.add(book.coverId)
      covers.push({ id: book.coverId, blob, type: blob.type, updatedAt: now })
    }
    return book
  })
  const counts = Object.fromEntries(COLLECTIONS.map((c) => [c, data[c].length]))
  counts.covers = covers.length
  const p = cleanPrefs(b.preferences)
  return {
    ok: true, data, dropped, counts, covers,
    preferences: { readerName: p.readerName, theme: p.theme, fontSize: p.fontSize, reducedMotion: p.reducedMotion, libraryView: p.libraryView, librarySort: p.librarySort },
    exportedAt: typeof b.exportedAt === 'string' ? b.exportedAt : '',
  }
}

/** Merge: records from the backup are added; for the same id the newer one wins. */
export function mergeData(cur: AppData, inc: AppData): AppData {
  const out = { ...cur }
  for (const c of COLLECTIONS) {
    const map = new Map((cur[c] as { id: string; updatedAt: string }[]).map((r) => [r.id, r]))
    for (const r of inc[c] as { id: string; updatedAt: string }[]) {
      const prev = map.get(r.id)
      if (!prev || prev.updatedAt < r.updatedAt) map.set(r.id, r)
    }
    ;(out as Record<string, unknown>)[c] = [...map.values()]
  }
  return sanitizeData(out).data
}
