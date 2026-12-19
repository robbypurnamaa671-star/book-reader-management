// CSV export of the book list (RFC 4180 quoting, UTF-8 with BOM so spreadsheet apps detect the encoding).
import type { AppData } from '../types/models'
import { dayOf } from './date'
import { FORMAT_LABEL, STATUS_LABEL } from './labels'
import { bookProgress } from './progress'

export function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v)
  // Neutralise spreadsheet formulas.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export function toCSV(rows: unknown[][]): string {
  return '\ufeff' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

export function booksCSV(d: AppData): string {
  const colNames = new Map<string, string[]>()
  for (const c of d.collections) for (const id of c.bookIds) colNames.set(id, [...(colNames.get(id) ?? []), c.name])
  const header = ['Title', 'Author', 'Category', 'Format', 'Status', 'Progress %', 'Current page', 'Total pages', 'Rating', 'Favorite', 'Publisher', 'Year', 'ISBN', 'Date added', 'Date finished', 'Collections']
  const rows = [...d.books]
    .sort((a, b) => a.title.localeCompare(b.title))
    .map((b) => {
      const p = bookProgress(b)
      return [
        b.title, b.author, b.category, FORMAT_LABEL[b.format], STATUS_LABEL[b.status], p.pct ?? '', b.pages ? b.currentPage : '', b.pages ?? '',
        b.rating || '', b.favorite ? 'Yes' : 'No', b.publisher, b.year ?? '', b.isbn, dayOf(b.createdAt), b.finishedAt ? dayOf(b.finishedAt) : '',
        (colNames.get(b.id) ?? []).join('; '),
      ]
    })
  return toCSV([header, ...rows])
}

export function sessionsCSV(d: AppData): string {
  const title = new Map(d.books.map((b) => [b.id, b.title]))
  const header = ['Date', 'Book', 'Minutes', 'Start page', 'End page', 'Pages read', 'Note']
  const rows = [...d.sessions]
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt))
    .map((s) => [s.date, title.get(s.bookId) ?? '', Math.round(s.durationSec / 60), s.startPage ?? '', s.endPage ?? '', s.pagesRead, s.note])
  return toCSV([header, ...rows])
}

export function notesCSV(d: AppData): string {
  const title = new Map(d.books.map((b) => [b.id, b.title]))
  const header = ['Book', 'Type', 'Title', 'Page', 'Content', 'Tags', 'Favorite', 'Created']
  const rows = [...d.notes]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((n) => [title.get(n.bookId) ?? '', n.type === 'quote' ? 'Quote' : 'Note', n.title, n.page ?? '', n.content, n.tags.join('; '), n.favorite ? 'Yes' : 'No', dayOf(n.createdAt)])
  return toCSV([header, ...rows])
}
