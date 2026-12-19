import { AlertTriangle, FileJson, FileSpreadsheet, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button, Card, confirmDialog, Notice, Page, Section, Sheet } from '../../components/ui'
import { getAllCovers, usingFallback } from '../../database/db'
import { backupFilename, buildBackup, mergeData, parseBackup, stamp, type ParsedBackup } from '../../database/backup'
import { forgetAllCovers } from '../../services/covers'
import { exportFile, readFileText } from '../../services/share'
import { getData, getPrefs, replaceData, setPrefs, useData } from '../../services/store'
import { toast } from '../../services/toast'
import { booksCSV, notesCSV, sessionsCSV } from '../../utils/csv'

const LABELS: Record<string, string> = {
  books: 'Books', progress: 'Progress entries', sessions: 'Reading sessions', goals: 'Goals', notes: 'Notes', collections: 'Collections',
  reviews: 'Reviews', wishlist: 'Wishlist entries', reminders: 'Reminders', categories: 'Custom categories', covers: 'Cover images',
}

export default function DataScreen() {
  const data = useData()
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [parsed, setParsed] = useState<Extract<ParsedBackup, { ok: true }> | null>(null)

  const exportJSON = async () => {
    setBusy(true)
    try {
      const covers = await getAllCovers().catch(() => [])
      const b = await buildBackup(getData(), getPrefs(), covers)
      toast(await exportFile(backupFilename(), JSON.stringify(b, null, 1)))
    } catch {
      toast('The backup could not be created.', 'error')
    }
    setBusy(false)
  }
  const exportCSV = async (kind: 'books' | 'sessions' | 'notes') => {
    const d = getData()
    const text = kind === 'books' ? booksCSV(d) : kind === 'sessions' ? sessionsCSV(d) : notesCSV(d)
    toast(await exportFile(`book-reader-${kind}-${stamp()}.csv`, text, 'text/csv'))
  }
  const pick = async (f: File | undefined) => {
    if (!f) return
    if (f.size > 60 * 1024 * 1024) return toast('This file is too large to be a backup.', 'error')
    try {
      const r = parseBackup(await readFileText(f))
      if (!r.ok) return toast(r.error, 'error')
      setParsed(r)
    } catch {
      toast('The file could not be read.', 'error')
    }
  }
  const apply = async (mode: 'merge' | 'replace') => {
    if (!parsed) return
    if (mode === 'replace' && !(await confirmDialog({ title: 'Replace all data?', text: 'Everything currently in the app will be deleted and replaced with the backup. This cannot be undone.', confirm: 'Replace', danger: true }))) return
    setBusy(true)
    let ok: boolean
    if (mode === 'replace') ok = await replaceData(parsed.data, parsed.covers)
    else {
      const existing = await getAllCovers().catch(() => [])
      const ids = new Set(parsed.covers.map((c) => c.id))
      ok = await replaceData(mergeData(getData(), parsed.data), [...existing.filter((c) => !ids.has(c.id)), ...parsed.covers])
    }
    setBusy(false)
    if (!ok) return toast('Import failed. Your data was not changed.', 'error')
    forgetAllCovers()
    if (mode === 'replace') setPrefs(parsed.preferences)
    setParsed(null)
    toast(mode === 'replace' ? 'Backup restored' : 'Backup merged')
  }

  return (
    <Page title="Backup & Export" back>
      {usingFallback() && (
        <Notice tone="warn" className="mb-4" icon={<AlertTriangle size={18} />}>
          The device database is unavailable, so the app is using limited storage and cannot keep cover images. Export a backup regularly.
        </Notice>
      )}
      <Section title="Full backup">
        <Card>
          <p className="text-sm text-muted">One JSON file with your books, covers, progress, sessions, notes, collections, goals, reviews, wishlist, reminders and categories.</p>
          <Button variant="primary" className="mt-3 w-full" icon={<FileJson size={18} />} onClick={exportJSON} disabled={busy}>
            Export all data (JSON)
          </Button>
          <p className="mt-2 text-xs text-muted">Cover images are included inside the file (as small, compressed images), so restoring on a new phone brings them back.</p>
        </Card>
      </Section>
      <Section title="Spreadsheet export (CSV)">
        <Card className="flex flex-col gap-2">
          <Button icon={<FileSpreadsheet size={18} />} onClick={() => exportCSV('books')} disabled={!data.books.length}>
            Library ({data.books.length} books)
          </Button>
          <Button icon={<FileSpreadsheet size={18} />} onClick={() => exportCSV('sessions')} disabled={!data.sessions.length}>
            Reading history ({data.sessions.length} sessions)
          </Button>
          <Button icon={<FileSpreadsheet size={18} />} onClick={() => exportCSV('notes')} disabled={!data.notes.length}>
            Notes ({data.notes.length})
          </Button>
          <p className="text-xs text-muted">CSV files open in any spreadsheet app. They are for reading, not for restoring.</p>
        </Card>
      </Section>
      <Section title="Import / restore">
        <Card>
          <p className="text-sm text-muted">Choose a JSON backup made by this app. It is checked before anything changes, and you choose whether to merge or replace.</p>
          <Button className="mt-3 w-full" icon={<Upload size={18} />} onClick={() => fileRef.current?.click()} disabled={busy}>
            Choose backup file
          </Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => (pick(e.target.files?.[0]), (e.target.value = ''))} />
        </Card>
      </Section>
      <Sheet open={!!parsed} onClose={() => setParsed(null)} title="Backup checked">
        {parsed && (
          <>
            {parsed.exportedAt && <p className="mb-2 text-sm text-muted">Made on {new Date(parsed.exportedAt).toLocaleString('en-GB')}</p>}
            <ul className="mb-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              {Object.entries(parsed.counts).map(([k, v]) => (
                <li key={k} className="flex justify-between">
                  <span className="text-muted">{LABELS[k] ?? k}</span>
                  <span className="tabular-nums">{v}</span>
                </li>
              ))}
            </ul>
            {parsed.dropped > 0 && <Notice tone="warn" className="mb-3">{parsed.dropped} invalid record(s) will be skipped.</Notice>}
            <div className="flex flex-col gap-2">
              <Button variant="primary" onClick={() => apply('merge')} disabled={busy}>
                Merge with my data
              </Button>
              <p className="-mt-1 text-xs text-muted">Adds what is missing; where a record exists in both, the newer one is kept.</p>
              <Button variant="danger" onClick={() => apply('replace')} disabled={busy}>
                Replace all my data
              </Button>
            </div>
          </>
        )}
      </Sheet>
    </Page>
  )
}
