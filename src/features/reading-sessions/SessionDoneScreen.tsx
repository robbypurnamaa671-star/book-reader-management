import { Check, NotebookPen } from 'lucide-react'
import { useNavigate, useParams } from 'react-router'
import { BookCover } from '../../components/books'
import { Button, ProgressBar } from '../../components/ui'
import { bookById, useData } from '../../services/store'
import { fmtMinutes } from '../../utils/date'
import { bookProgress } from '../../utils/progress'

export default function SessionDoneScreen() {
  const { id } = useParams()
  const data = useData()
  const nav = useNavigate()
  const s = data.sessions.find((x) => x.id === id)
  const book = bookById(s?.bookId)
  if (!s || !book) {
    return (
      <div className="p-8 text-center">
        <Button onClick={() => nav('/sessions', { replace: true })}>Back to sessions</Button>
      </div>
    )
  }
  const p = bookProgress(book)
  const today = data.sessions.filter((x) => x.date === s.date)
  const todayMin = today.reduce((t, x) => t + x.durationSec / 60, 0)
  return (
    <div className="pt-safe pb-safe flex min-h-full flex-col bg-bg">
      <main className="anim-page mx-auto flex w-full max-w-md flex-1 flex-col items-center px-6 pt-10 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-accent-soft text-accent-strong">
          <Check size={32} />
        </span>
        <h1 className="serif mt-4 text-[1.75rem] font-semibold">Session saved</h1>
        <p className="mt-1 text-muted">{book.status === 'completed' ? 'And the book is finished. Well done.' : 'Every page brings you somewhere new.'}</p>
        <div className="card-shadow mt-8 w-full rounded-3xl border border-line/70 bg-surface p-5 text-left">
          <div className="flex items-center gap-3">
            <BookCover book={book} size="sm" />
            <div className="min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted">Today's reading session</div>
              <div className="serif truncate text-lg font-semibold">{book.title}</div>
            </div>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-surface-2 p-3">
              <dt className="text-xs text-muted">Duration</dt>
              <dd className="text-xl font-semibold">{fmtMinutes(s.durationSec / 60)}</dd>
            </div>
            <div className="rounded-2xl bg-surface-2 p-3">
              <dt className="text-xs text-muted">Pages read</dt>
              <dd className="text-xl font-semibold">{s.endPage !== null ? s.pagesRead : '—'}</dd>
            </div>
          </dl>
          {p.pct !== null && (
            <div className="mt-4">
              <div className="mb-1 flex justify-between text-xs text-muted">
                <span>{p.label}</span>
                <span className="font-semibold text-ink">{p.pct}%</span>
              </div>
              <ProgressBar pct={p.pct} tone={book.status === 'completed' ? 'good' : 'accent'} />
            </div>
          )}
          {today.length > 1 && <p className="mt-3 text-xs text-muted">{fmtMinutes(todayMin)} across {today.length} sessions today.</p>}
          {s.note && <p className="serif mt-3 border-l-2 border-gold pl-3 text-sm italic">{s.note}</p>}
        </div>
        <div className="mt-auto flex w-full flex-col gap-2 pb-6 pt-8">
          <Button variant="primary" size="lg" onClick={() => nav(`/book/${book.id}`, { replace: true })}>
            Done
          </Button>
          <Button variant="ghost" icon={<NotebookPen size={18} />} onClick={() => nav(`/notes/new?book=${book.id}`, { replace: true })}>
            Add a note from this session
          </Button>
          {book.status === 'completed' && (
            <Button variant="secondary" onClick={() => nav(`/book/${book.id}/review`, { replace: true })}>
              Rate and review the book
            </Button>
          )}
        </div>
      </main>
    </div>
  )
}
