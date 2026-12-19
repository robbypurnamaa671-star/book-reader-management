import { CalendarDays, Play, Plus, Timer, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { BookCover, BookPicker } from '../../components/books'
import { Button, Card, confirmDialog, Empty, FieldError, IconButton, Input, Label, Page, Section, Sheet, TextArea } from '../../components/ui'
import { useNow } from '../../hooks/useNow'
import { bookById, deleteSession, logSession, startSession, updateSessionNote, useActive, useData } from '../../services/store'
import { toast } from '../../services/toast'
import type { Book, ReadingSession } from '../../types/models'
import { addDays, fmtClock, fmtDate, fmtMinutes, fmtTime, startOfWeek, todayISO } from '../../utils/date'
import { bookProgress, reachesEnd, validatePosition } from '../../utils/progress'
import { elapsedMs } from '../../utils/timer'

export default function SessionsScreen() {
  const data = useData()
  const active = useActive()
  const nav = useNavigate()
  const now = useNow(1000, !!active)
  const [picker, setPicker] = useState(false)
  const [logOpen, setLogOpen] = useState(false)
  const [detail, setDetail] = useState<ReadingSession | null>(null)
  const today = todayISO()
  const groups = useMemo(() => {
    const m = new Map<string, ReadingSession[]>()
    for (const s of [...data.sessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt))) m.set(s.date, [...(m.get(s.date) ?? []), s])
    return [...m.entries()]
  }, [data.sessions])
  const weekStart = startOfWeek(today)
  const weekMin = data.sessions.filter((s) => s.date >= weekStart).reduce((t, s) => t + s.durationSec / 60, 0)
  const todayMin = data.sessions.filter((s) => s.date === today).reduce((t, s) => t + s.durationSec / 60, 0)
  const avg = data.sessions.length ? data.sessions.reduce((t, s) => t + s.durationSec, 0) / 60 / data.sessions.length : 0
  const begin = (b: Book) => {
    if (startSession(b.id)) nav('/session')
    else toast('A session is already running.', 'error')
  }
  const activeBook = active ? bookById(active.bookId) : undefined

  return (
    <Page title="Reading Sessions" back actions={<IconButton label="Log a past session" onClick={() => setLogOpen(true)}><Plus size={22} /></IconButton>}>
      {active && activeBook ? (
        <Card onClick={() => nav('/session')} className="hero mb-6 !border-0">
          <div className="flex items-center gap-4">
            <BookCover book={activeBook} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#c5a46d]">{active.runningSince ? 'Session in progress' : 'Session paused'}</div>
              <div className="serif truncate text-lg font-semibold">{activeBook.title}</div>
              <div className="text-2xl font-light tabular-nums">{fmtClock(elapsedMs(active, now) / 1000)}</div>
            </div>
            <span className="rounded-xl bg-[#c5a46d] px-3 py-2 text-sm font-semibold text-[#1c2a24]">{active.runningSince ? 'Open' : 'Resume'}</span>
          </div>
        </Card>
      ) : (
        <Card className="mb-6">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent-strong">
              <Timer size={24} />
            </span>
            <div className="flex-1">
              <div className="font-semibold">Start a reading session</div>
              <div className="text-sm text-muted">Time your reading and record pages.</div>
            </div>
          </div>
          <Button variant="primary" className="mt-4 w-full" icon={<Play size={16} fill="currentColor" />} onClick={() => setPicker(true)} disabled={!data.books.length}>
            Choose a book
          </Button>
          {!data.books.length && <p className="mt-2 text-center text-xs text-muted">Add a book to your library first.</p>}
        </Card>
      )}

      {data.sessions.length > 0 && (
        <div className="mb-6 grid grid-cols-3 gap-2 text-center">
          {[
            ['Today', fmtMinutes(todayMin)],
            ['This week', fmtMinutes(weekMin)],
            ['Average', fmtMinutes(avg)],
          ].map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-surface-2 px-1 py-3">
              <div className="font-semibold tabular-nums">{v}</div>
              <div className="text-[0.6875rem] text-muted">{k}</div>
            </div>
          ))}
        </div>
      )}

      {groups.length === 0 ? (
        <Empty icon={<CalendarDays size={32} />} title="No sessions yet" text="Your reading sessions will be listed here with their time and pages." />
      ) : (
        groups.map(([date, list]) => (
          <Section key={date} title={date === today ? 'Today' : date === addDays(today, -1) ? 'Yesterday' : fmtDate(date)} action={<span className="text-xs text-muted">{fmtMinutes(list.reduce((t, s) => t + s.durationSec / 60, 0))}</span>}>
            <div className="flex flex-col gap-2">
              {list.map((s) => {
                const b = bookById(s.bookId)
                return (
                  <Card key={s.id} onClick={() => setDetail(s)} className="flex items-center gap-3 !p-3">
                    {b && <BookCover book={b} size="xs" />}
                    <div className="min-w-0 flex-1">
                      <div className="serif truncate font-semibold">{b?.title ?? 'Deleted book'}</div>
                      <div className="text-xs text-muted">
                        {fmtTime(s.startedAt)} · {fmtMinutes(s.durationSec / 60)}
                        {s.endPage !== null ? ` · ${s.pagesRead} pages` : ''}
                      </div>
                      {s.note && <div className="mt-0.5 truncate text-xs italic text-muted">{s.note}</div>}
                    </div>
                  </Card>
                )
              })}
            </div>
          </Section>
        ))
      )}

      <BookPicker open={picker} onClose={() => setPicker(false)} books={data.books} onPick={begin} title="Read which book?" />
      <LogSessionSheet open={logOpen} onClose={() => setLogOpen(false)} />
      <SessionDetailSheet session={detail} onClose={() => setDetail(null)} />
    </Page>
  )
}

function SessionDetailSheet({ session, onClose }: { session: ReadingSession | null; onClose: () => void }) {
  const [note, setNote] = useState('')
  const [key, setKey] = useState('')
  if (session && key !== session.id) {
    setKey(session.id)
    setNote(session.note)
  }
  const b = session ? bookById(session.bookId) : undefined
  if (!session) return null
  return (
    <Sheet
      open={!!session}
      onClose={onClose}
      title="Session"
      footer={
        <>
          <IconButton
            label="Delete session"
            className="text-danger"
            onClick={async () => {
              if (!(await confirmDialog({ title: 'Delete this session?', text: 'Its time and pages will no longer count in your statistics. The book keeps its current position.', confirm: 'Delete', danger: true }))) return
              await deleteSession(session.id)
              onClose()
              toast('Session deleted')
            }}
          >
            <Trash2 size={20} />
          </IconButton>
          <Button variant="primary" className="flex-1" onClick={async () => (await updateSessionNote(session.id, note), onClose(), toast('Saved'))}>
            Save note
          </Button>
        </>
      }
    >
      <div className="serif text-lg font-semibold">{b?.title}</div>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-xl bg-surface-2 p-3"><dt className="text-xs text-muted">Date</dt><dd>{fmtDate(session.date)}, {fmtTime(session.startedAt)}</dd></div>
        <div className="rounded-xl bg-surface-2 p-3"><dt className="text-xs text-muted">Duration</dt><dd>{fmtMinutes(session.durationSec / 60)}</dd></div>
        <div className="rounded-xl bg-surface-2 p-3"><dt className="text-xs text-muted">Pages</dt><dd>{session.startPage !== null && session.endPage !== null ? `${session.startPage} → ${session.endPage}` : '—'}</dd></div>
        <div className="rounded-xl bg-surface-2 p-3"><dt className="text-xs text-muted">Pages read</dt><dd>{session.pagesRead}</dd></div>
      </dl>
      <Label label="Note">
        <TextArea rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
      </Label>
    </Sheet>
  )
}

/** Record reading done without the timer. */
function LogSessionSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const data = useData()
  const [book, setBook] = useState<Book | null>(null)
  const [picker, setPicker] = useState(false)
  const [date, setDate] = useState(todayISO())
  const [minutes, setMinutes] = useState('')
  const [endRaw, setEndRaw] = useState('')
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')
  const p = book ? bookProgress(book) : null
  const reset = () => {
    setBook(null)
    setMinutes('')
    setEndRaw('')
    setNote('')
    setErr('')
    setDate(todayISO())
  }
  const save = async () => {
    if (!book) return setErr('Choose a book.')
    const m = Number(minutes)
    if (!minutes || !Number.isFinite(m) || m <= 0 || m > 720) return setErr('Enter the minutes you read (1–720).')
    if (date > todayISO()) return setErr('The date can’t be in the future.')
    const end = endRaw.trim() ? Number(endRaw) : null
    if (end !== null && p?.unit) {
      const e = validatePosition(end, p.total, p.unit)
      if (e) return setErr(e)
    }
    let complete = false
    if (end !== null && p && reachesEnd(end, p.total) && book.status !== 'completed') {
      complete = await confirmDialog({ title: 'Finished the book?', text: 'Mark it as completed?', confirm: 'Mark completed' })
    }
    const rec = await logSession({ bookId: book.id, date, minutes: m, endPos: end, note, complete })
    if (!rec) return setErr('Could not save the session.')
    toast('Session added')
    reset()
    onClose()
  }
  return (
    <>
      <Sheet open={open && !picker} onClose={() => (reset(), onClose())} title="Log a past session" footer={<Button variant="primary" className="flex-1" onClick={save}>Save session</Button>}>
        <Label label="Book" group>
          <button type="button" onClick={() => setPicker(true)} className="flex min-h-12 w-full items-center gap-3 rounded-2xl border border-line bg-surface px-3 text-left">
            {book ? (
              <>
                <BookCover book={book} size="xs" />
                <span className="serif truncate font-semibold">{book.title}</span>
              </>
            ) : (
              <span className="text-muted">Choose a book…</span>
            )}
          </button>
        </Label>
        <div className="grid grid-cols-2 gap-3">
          <Label label="Date">
            <Input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value || todayISO())} />
          </Label>
          <Label label="Minutes read">
            <Input inputMode="numeric" value={minutes} onChange={(e) => (setMinutes(e.target.value.replace(/\D/g, '').slice(0, 3)), setErr(''))} placeholder="e.g. 25" />
          </Label>
        </div>
        {p?.unit && (
          <Label label={p.unit === 'page' ? `Stopped on page (now ${p.current})` : `Position in minutes (now ${p.current})`} hint="Optional">
            <Input inputMode="numeric" value={endRaw} onChange={(e) => (setEndRaw(e.target.value.replace(/\D/g, '').slice(0, 6)), setErr(''))} placeholder={p.total ? `up to ${p.total}` : ''} />
          </Label>
        )}
        <Label label="Note (optional)">
          <TextArea rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
        </Label>
        <FieldError msg={err} />
      </Sheet>
      <BookPicker open={picker} onClose={() => setPicker(false)} books={data.books} onPick={(b) => (setBook(b), setEndRaw(''), setErr(''))} />
    </>
  )
}
