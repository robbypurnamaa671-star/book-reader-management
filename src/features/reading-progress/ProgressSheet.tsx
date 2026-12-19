import { Minus, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button, confirmDialog, FieldError, Sheet } from '../../components/ui'
import { setStatus, updateProgress } from '../../services/store'
import { toast } from '../../services/toast'
import type { Book } from '../../types/models'
import { bookProgress, pctOf, reachesEnd, validatePosition } from '../../utils/progress'

/** Quick progress update: page (or minute for audiobooks), with completion confirmation. */
export function ProgressSheet({ book, open, onClose }: { book: Book | null; open: boolean; onClose: () => void }) {
  const nav = useNavigate()
  const p = book ? bookProgress(book) : null
  const [raw, setRaw] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (open && p) {
      setRaw(String(p.current))
      setErr('')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, book?.id])
  if (!book || !p) return null
  const unit = p.unit
  const value = raw.trim() === '' ? NaN : Number(raw)
  const valid = unit ? validatePosition(value, p.total, unit) === null : false
  const pct = valid && p.total ? pctOf(value, p.total) : p.pct ?? 0
  const step = (d: number) => {
    const base = Number.isFinite(value) ? value : p.current
    const next = Math.max(0, Math.min(p.total ?? Infinity, base + d))
    setRaw(String(next))
    setErr('')
  }
  const save = async () => {
    if (!unit) return
    const e = validatePosition(value, p.total, unit)
    if (e) return setErr(e)
    setBusy(true)
    let complete = false
    if (reachesEnd(value, p.total) && book.status !== 'completed') {
      complete = await confirmDialog({
        title: 'Finished the book?',
        text: `You reached the end of "${book.title}". Mark it as completed?`,
        confirm: 'Mark completed',
      })
    }
    const ok = await updateProgress(book.id, value, { complete })
    setBusy(false)
    if (!ok) return
    onClose()
    if (complete) {
      toast('Completed. Congratulations!', 'ok', { label: 'Rate it', run: () => nav(`/book/${book.id}/review`) })
    } else toast(unit === 'page' ? `Saved: page ${value}` : 'Position saved')
  }

  if (p.mode === 'manual') {
    return (
      <Sheet open={open} onClose={onClose} title="Update progress">
        <p className="mb-4 text-sm text-muted">
          {book.format === 'audiobook' ? 'This audiobook has no length set, so progress is tracked by status.' : 'This book has no page count, so progress is tracked by status.'}{' '}
          Add {book.format === 'audiobook' ? 'its length' : 'the total pages'} in Edit to track it precisely.
        </p>
        <div className="flex flex-col gap-2">
          {book.status !== 'reading' && book.status !== 'completed' && (
            <Button variant="secondary" onClick={() => setStatus(book.id, 'reading').then(onClose)}>Mark as currently reading</Button>
          )}
          {book.status !== 'completed' && (
            <Button variant="primary" onClick={() => setStatus(book.id, 'completed').then(() => (onClose(), toast('Completed. Congratulations!')))}>Mark as completed</Button>
          )}
          <Button variant="ghost" onClick={() => (onClose(), nav(`/book/${book.id}/edit`))}>Edit book details</Button>
        </div>
      </Sheet>
    )
  }

  const quick = unit === 'page' ? [1, 5, 10, 20] : [5, 15, 30, 60]
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Update progress"
      footer={
        <Button variant="primary" className="flex-1" onClick={save} disabled={busy || !raw.trim()}>
          Save progress
        </Button>
      }
    >
      <p className="serif mb-4 line-clamp-1 text-base font-semibold">{book.title}</p>
      <label htmlFor="pos" className="mb-1.5 block text-sm font-medium">
        {unit === 'page' ? 'Current page' : 'Listening position (minutes)'}
      </label>
      <div className="flex items-center gap-2">
        <button type="button" aria-label={unit === 'page' ? 'One page back' : 'One minute back'} onClick={() => step(-1)} className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-line bg-surface-2 active:scale-95">
          <Minus size={20} />
        </button>
        <div className="flex h-14 min-w-0 flex-1 items-center justify-center rounded-2xl border border-line bg-surface px-3 focus-within:border-accent">
          <input
            id="pos"
            inputMode="numeric"
            value={raw}
            aria-invalid={!!err || undefined}
            aria-describedby="pos-help"
            onChange={(e) => {
              setRaw(e.target.value.replace(/[^\d]/g, '').slice(0, 6))
              setErr('')
            }}
            onFocus={(e) => e.target.select()}
            className="w-full min-w-0 bg-transparent text-center text-2xl font-semibold tabular-nums outline-none focus-visible:outline-none"
          />
          <span className="shrink-0 text-sm text-muted">/ {p.total}</span>
        </div>
        <button type="button" aria-label={unit === 'page' ? 'One page forward' : 'One minute forward'} onClick={() => step(1)} className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-line bg-surface-2 active:scale-95">
          <Plus size={20} />
        </button>
      </div>
      <FieldError msg={err} />
      <div className="mt-3 flex gap-2" role="group" aria-label="Quick add">
        {quick.map((q) => (
          <button key={q} type="button" onClick={() => step(q)} className="min-h-11 flex-1 rounded-xl border border-line bg-surface text-sm font-medium active:bg-surface-2">
            +{q}
          </button>
        ))}
      </div>
      <input
        type="range"
        min={0}
        max={p.total ?? 0}
        value={Number.isFinite(value) ? Math.min(value, p.total ?? 0) : p.current}
        onChange={(e) => setRaw(e.target.value)}
        aria-label="Position slider"
        className="mt-2 w-full"
      />
      <div id="pos-help" className="flex justify-between text-sm text-muted">
        <span className="font-medium text-ink">{pct}% complete</span>
        <span>{valid && p.total !== null ? `${p.total - value} ${unit === 'page' ? 'pages' : 'min'} left` : ''}</span>
      </div>
    </Sheet>
  )
}
