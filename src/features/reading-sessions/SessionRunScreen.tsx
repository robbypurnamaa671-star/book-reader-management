import { ChevronDown, Pause, Play, Square, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { BookCover } from '../../components/books'
import { Button, confirmDialog, FieldError, IconButton, Label, Sheet, TextArea } from '../../components/ui'
import { useNow } from '../../hooks/useNow'
import { bookById, discardSession, finishSession, pauseSession, resumeSession, useActive } from '../../services/store'
import { toast } from '../../services/toast'
import { fmtClock } from '../../utils/date'
import { bookProgress, reachesEnd, validatePosition } from '../../utils/progress'
import { elapsedMs } from '../../utils/timer'
import { cx } from '../../utils/util'

export default function SessionRunScreen() {
  const a = useActive()
  const nav = useNavigate()
  const now = useNow(1000, !!a && a.runningSince !== null)
  const [finishing, setFinishing] = useState(false)
  const [endRaw, setEndRaw] = useState('')
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)
  // Keep the screen awake is not needed: the timer uses wall-clock time and survives sleep.
  useEffect(() => {
    if (finishing && a) {
      const b = bookById(a.bookId)
      const p = b ? bookProgress(b) : null
      setEndRaw(p && p.unit ? String(p.current) : '')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finishing])
  if (!a) return saving ? null : <Navigate to="/sessions" replace />
  const book = bookById(a.bookId)
  if (!book) return <Navigate to="/sessions" replace />
  const p = bookProgress(book)
  const ms = elapsedMs(a, now)
  const running = a.runningSince !== null
  const startPos = p.unit === 'page' ? a.startPage : a.startMin
  const endVal = endRaw.trim() === '' ? null : Number(endRaw)
  const delta = endVal !== null && startPos !== null ? endVal - startPos : null

  const finish = async () => {
    if (p.unit && endVal !== null) {
      const e = validatePosition(endVal, p.total, p.unit)
      if (e) return setErr(e)
    }
    let complete = false
    if (p.unit && endVal !== null && reachesEnd(endVal, p.total) && book.status !== 'completed') {
      complete = await confirmDialog({ title: 'Finished the book?', text: `You reached the end of "${book.title}". Mark it as completed?`, confirm: 'Mark completed' })
    }
    setSaving(true)
    const rec = await finishSession({ endPos: p.unit ? endVal : null, note, complete })
    if (!rec) {
      setSaving(false)
      return toast('Could not save the session.', 'error')
    }
    nav(`/session/done/${rec.id}`, { replace: true })
  }
  const discard = async () => {
    if (!(await confirmDialog({ title: 'Discard this session?', text: 'The time will not be saved.', confirm: 'Discard', danger: true }))) return
    discardSession()
    nav('/sessions', { replace: true })
  }

  return (
    <div className="pt-safe pb-safe flex min-h-full flex-col bg-bg">
      <header className="flex items-center px-2 pt-1">
        <IconButton label="Minimise (the session keeps running)" onClick={() => nav(-1)}>
          <ChevronDown size={26} />
        </IconButton>
        <span className="flex-1 text-center text-sm font-medium text-muted">Reading session</span>
        <IconButton label="Discard session" onClick={discard}>
          <Trash2 size={20} />
        </IconButton>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center px-6 pb-8 text-center">
        <BookCover book={book} size="md" className="mt-4 w-28" />
        <h1 className="serif mt-4 line-clamp-2 text-xl font-semibold">{book.title}</h1>
        {book.author && <p className="text-sm text-muted">{book.author}</p>}
        <div className="relative my-8 flex h-60 w-60 items-center justify-center">
          <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
            <circle cx="100" cy="100" r="92" fill="none" stroke="var(--c-line)" strokeWidth="3" />
            <circle
              cx="100"
              cy="100"
              r="92"
              fill="none"
              stroke="var(--c-gold)"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 92}
              strokeDashoffset={2 * Math.PI * 92 * (1 - ((ms / 1000) % 3600) / 3600)}
              style={{ transition: 'stroke-dashoffset 1s linear' }}
            />
          </svg>
          <div>
            <div className="text-5xl font-light tabular-nums tracking-tight" role="timer" aria-live="off" aria-label={`Elapsed ${fmtClock(ms / 1000)}`}>
              {fmtClock(ms / 1000)}
            </div>
            <div className={cx('mt-2 text-sm font-medium', running ? 'text-accent-strong' : 'text-gold-ink')} aria-live="polite">
              {running ? 'Reading…' : 'Paused'}
            </div>
          </div>
        </div>
        {startPos !== null && p.unit && (
          <p className="mb-6 text-sm text-muted">Started at {p.unit === 'page' ? `page ${startPos}` : `${startPos} min`}{p.total ? ` of ${p.total}` : ''}</p>
        )}
        <div className="mt-auto flex w-full items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => (running ? pauseSession() : resumeSession())}
            className="flex h-20 w-20 items-center justify-center rounded-full bg-accent text-accent-ink shadow-lg active:scale-95"
            aria-label={running ? 'Pause' : 'Resume'}
          >
            {running ? <Pause size={30} fill="currentColor" /> : <Play size={30} fill="currentColor" className="ml-1" />}
          </button>
          <button
            type="button"
            onClick={() => (pauseSession(), setFinishing(true))}
            className="flex h-20 min-w-20 flex-col items-center justify-center gap-1 rounded-full border border-line bg-surface px-5 text-xs font-semibold active:scale-95"
            aria-label="Finish session"
          >
            <Square size={22} fill="currentColor" />
            Finish
          </button>
        </div>
        <p className="mt-5 text-xs text-muted">The timer keeps counting if you leave the app or lock the screen.</p>
      </main>

      <Sheet
        open={finishing}
        onClose={() => (setFinishing(false), setErr(''))}
        title="Finish session"
        footer={
          <Button variant="primary" className="flex-1" onClick={finish} disabled={saving}>
            Save session · {fmtClock(ms / 1000)}
          </Button>
        }
      >
        {p.unit ? (
          <Label label={p.unit === 'page' ? 'Which page did you stop on?' : 'Listening position (minutes)'} hint={delta !== null && delta > 0 ? `${delta} ${p.unit === 'page' ? 'pages' : 'minutes'} this session` : p.total ? `of ${p.total}` : undefined}>
            <input
              inputMode="numeric"
              value={endRaw}
              onChange={(e) => (setEndRaw(e.target.value.replace(/\D/g, '').slice(0, 6)), setErr(''))}
              onFocus={(e) => e.target.select()}
              className="min-h-14 w-full rounded-2xl border border-line bg-surface px-4 text-center text-2xl font-semibold tabular-nums outline-none focus:border-accent"
              aria-invalid={!!err || undefined}
            />
            <FieldError msg={err} />
          </Label>
        ) : (
          <p className="mb-4 text-sm text-muted">This book has no page count, so only the reading time is recorded.</p>
        )}
        <Label label="Session note (optional)">
          <TextArea rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} placeholder="A thought, a feeling, where the story is…" />
        </Label>
        <button type="button" className="min-h-10 text-sm font-medium text-accent-strong" onClick={() => (setFinishing(false), resumeSession())}>
          Keep reading instead
        </button>
      </Sheet>
    </div>
  )
}
