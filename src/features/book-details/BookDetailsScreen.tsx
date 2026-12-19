import { CheckCircle2, ChevronRight, Edit3, Heart, Layers, MoreVertical, NotebookPen, Play, Plus, Quote, Star, Timer, Trash2, TrendingUp } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { BookCover, Stars, StatusBadge } from '../../components/books'
import { ActionSheet, Badge, Button, Card, Chip, confirmDialog, Empty, IconButton, Page, ProgressBar, Section, Sheet } from '../../components/ui'
import {
  bookById, deleteBook, deleteProgressEntry, setInCollection, setStatus, startSession, toggleBookFavorite, useActive, useData,
} from '../../services/store'
import { toast } from '../../services/toast'
import { READING_STATUSES } from '../../types/models'
import { dayOf, fmtDate, fmtMinutes, fmtWhen } from '../../utils/date'
import { FORMAT_LABEL, STATUS_LABEL } from '../../utils/labels'
import { bookProgress, fmtHM, pagesFromEntries, sessionMinutes } from '../../utils/progress'
import { cx } from '../../utils/util'
import { ProgressSheet } from '../reading-progress/ProgressSheet'

export default function BookDetailsScreen() {
  const { id } = useParams()
  const data = useData()
  const active = useActive()
  const nav = useNavigate()
  const book = bookById(id)
  const [progressOpen, setProgressOpen] = useState(false)
  const [menu, setMenu] = useState(false)
  const [statusSheet, setStatusSheet] = useState(false)
  const [colSheet, setColSheet] = useState(false)
  const [showAllHistory, setShowAllHistory] = useState(false)

  const notes = useMemo(() => data.notes.filter((n) => n.bookId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [data.notes, id])
  const sessions = useMemo(() => data.sessions.filter((s) => s.bookId === id), [data.sessions, id])
  const entries = useMemo(() => data.progress.filter((p) => p.bookId === id), [data.progress, id])
  const cols = data.collections.filter((c) => id && c.bookIds.includes(id))
  const review = data.reviews.find((r) => r.bookId === id)
  const history = useMemo(() => {
    const items = [
      ...sessions.map((s) => ({ key: 's' + s.id, at: s.endedAt, kind: 'session' as const, s })),
      ...entries.filter((e) => !e.sessionId).map((e) => ({ key: 'p' + e.id, at: e.createdAt, kind: 'progress' as const, e })),
    ]
    return items.sort((a, b) => b.at.localeCompare(a.at))
  }, [sessions, entries])

  if (!book) {
    return (
      <Page title="Book" back>
        <Empty title="This book is no longer on your shelf." action={<Button onClick={() => nav('/library', { replace: true })}>Go to library</Button>} />
      </Page>
    )
  }
  const p = bookProgress(book)
  const sessionHere = active?.bookId === book.id
  const start = () => {
    if (active) return nav('/session')
    if (startSession(book.id)) nav('/session')
  }
  const remove = async () => {
    const extra = [notes.length && `${notes.length} note${notes.length > 1 ? 's' : ''}`, sessions.length && `${sessions.length} session${sessions.length > 1 ? 's' : ''}`].filter(Boolean).join(' and ')
    if (!(await confirmDialog({ title: `Delete "${book.title}"?`, text: `The book${extra ? `, its ${extra}` : ''} and its reading history will be removed from this device. This can't be undone.`, confirm: 'Delete', danger: true }))) return
    await deleteBook(book.id)
    toast('Book deleted')
    nav('/library', { replace: true })
  }
  const markCompleted = async () => {
    if (!(await confirmDialog({ title: 'Mark as completed?', text: 'Your position moves to the end of the book.', confirm: 'Mark completed' }))) return
    await setStatus(book.id, 'completed')
    toast('Completed. Congratulations!', 'ok', { label: 'Rate it', run: () => nav(`/book/${book.id}/review`) })
  }
  const totalMin = sessionMinutes(sessions)
  const pagesRead = pagesFromEntries(entries)

  return (
    <Page
      title=""
      back
      actions={
        <>
          <IconButton label={book.favorite ? 'Remove from favorites' : 'Add to favorites'} onClick={() => toggleBookFavorite(book.id)} className={book.favorite ? 'text-gold' : ''}>
            <Heart size={22} fill={book.favorite ? 'currentColor' : 'none'} />
          </IconButton>
          <IconButton label="More actions" onClick={() => setMenu(true)}>
            <MoreVertical size={22} />
          </IconButton>
        </>
      }
    >
      <div className="flex flex-col items-center text-center">
        <BookCover book={book} size="xl" />
        <h1 className="serif mt-5 text-[1.6rem] font-semibold leading-tight">{book.title}</h1>
        {book.author && <p className="mt-1 text-muted">{book.author}</p>}
        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
          <button type="button" onClick={() => setStatusSheet(true)} aria-label={`Status: ${STATUS_LABEL[book.status]}. Change status`}>
            <StatusBadge status={book.status} />
          </button>
          <Badge>{FORMAT_LABEL[book.format]}</Badge>
          {book.category && <Badge tone="gold">{book.category}</Badge>}
        </div>
        {book.rating > 0 && <Stars value={book.rating} size={18} className="mt-3" />}
      </div>

      <Card className="mt-6">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold">Reading progress</h2>
          <span className="text-sm text-muted">{p.label}</span>
        </div>
        {p.pct !== null ? (
          <>
            <div className="mt-3 flex items-center gap-3">
              <ProgressBar pct={p.pct} className="h-2.5" tone={book.status === 'completed' ? 'good' : 'accent'} />
              <span className="w-11 shrink-0 text-right text-lg font-semibold tabular-nums">{p.pct}%</span>
            </div>
            {p.remaining !== null && book.status !== 'completed' && (
              <p className="mt-1.5 text-xs text-muted">{p.unit === 'page' ? `${p.remaining} pages remaining` : `${fmtHM(p.remaining)} remaining`}</p>
            )}
          </>
        ) : (
          <p className="mt-2 text-sm text-muted">{book.format === 'audiobook' ? 'Add the audiobook length to track progress by time.' : 'Add the total pages to track progress by page.'}</p>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button onClick={() => setProgressOpen(true)} className="whitespace-nowrap px-2 !text-sm">
            Update progress
          </Button>
          <Button variant="primary" className="whitespace-nowrap px-2 !text-sm" onClick={start} icon={sessionHere ? <Timer size={17} /> : <Play size={15} fill="currentColor" />} disabled={!!active && !sessionHere}>
            {sessionHere ? 'Open session' : 'Start session'}
          </Button>
        </div>
        {active && !sessionHere && <p className="mt-2 text-xs text-muted">Another reading session is running. Finish it first.</p>}
      </Card>

      <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <Chip onClick={() => nav(`/notes/new?book=${book.id}`)}>
          <NotebookPen size={15} /> Add note
        </Chip>
        <Chip onClick={() => nav(`/notes/new?book=${book.id}&type=quote`)}>
          <Quote size={15} /> Add quote
        </Chip>
        {book.status !== 'completed' && (
          <Chip onClick={markCompleted}>
            <CheckCircle2 size={15} /> Mark as completed
          </Chip>
        )}
        <Chip onClick={() => nav(`/book/${book.id}/edit`)}>
          <Edit3 size={15} /> Edit book
        </Chip>
        <Chip onClick={() => setColSheet(true)}>
          <Layers size={15} /> Collections
        </Chip>
      </div>

      {(sessions.length > 0 || pagesRead > 0) && (
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-surface-2 py-3">
            <div className="text-lg font-semibold tabular-nums">{sessions.length}</div>
            <div className="text-[0.6875rem] text-muted">sessions</div>
          </div>
          <div className="rounded-2xl bg-surface-2 py-3">
            <div className="text-lg font-semibold tabular-nums">{fmtMinutes(totalMin)}</div>
            <div className="text-[0.6875rem] text-muted">reading time</div>
          </div>
          <div className="rounded-2xl bg-surface-2 py-3">
            <div className="text-lg font-semibold tabular-nums">{pagesRead}</div>
            <div className="text-[0.6875rem] text-muted">pages logged</div>
          </div>
        </div>
      )}

      {book.status === 'completed' && (
        <Section title="My review" className="mt-6">
          <Card onClick={() => nav(`/book/${book.id}/review`)}>
            {review && (review.review || review.liked || review.learned) ? (
              <>
                {book.rating > 0 && <Stars value={book.rating} />}
                <p className="prose-text mt-1 line-clamp-4 !text-[0.95rem]">{review.review || review.liked || review.learned}</p>
                {review.recommend && <p className="mt-2 text-xs text-muted">Would recommend: {review.recommend === 'yes' ? 'Yes' : review.recommend === 'no' ? 'No' : 'Maybe'}</p>}
              </>
            ) : (
              <div className="flex items-center gap-3 text-sm">
                <Star size={20} className="text-gold" />
                <span className="flex-1">Rate and review this book (private)</span>
                <ChevronRight size={18} className="text-muted" />
              </div>
            )}
          </Card>
        </Section>
      )}

      <Section
        title={`Notes & highlights${notes.length ? ` (${notes.length})` : ''}`}
        className="mt-6"
        action={
          <button type="button" className="flex min-h-9 items-center gap-1 text-sm font-medium text-accent-strong" onClick={() => nav(`/notes/new?book=${book.id}`)}>
            <Plus size={16} /> Add
          </button>
        }
      >
        {notes.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line px-4 py-5 text-center text-sm text-muted">Lessons, ideas and quotes you save from this book will appear here.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {notes.slice(0, 3).map((n) => (
              <Card key={n.id} onClick={() => nav(`/notes/${n.id}/edit`)} className="!p-3.5">
                <div className="flex items-center gap-2 text-xs text-muted">
                  {n.type === 'quote' ? <Quote size={13} className="text-gold" /> : <NotebookPen size={13} />}
                  {n.page !== null && <span>p. {n.page}</span>}
                  {n.favorite && <Heart size={12} className="text-gold" fill="currentColor" />}
                </div>
                {n.title && <div className="mt-1 font-medium">{n.title}</div>}
                <p className={cx('mt-0.5 line-clamp-3 text-sm', n.type === 'quote' && 'serif italic')}>{n.type === 'quote' ? `“${n.content}”` : n.content}</p>
              </Card>
            ))}
            {notes.length > 3 && (
              <Button variant="ghost" onClick={() => nav(`/notes?book=${book.id}`)}>
                All {notes.length} notes
              </Button>
            )}
          </div>
        )}
      </Section>

      {(book.description || book.notes) && (
        <Section title="About this book">
          {book.description && <p className="prose-text">{book.description}</p>}
          {book.notes && (
            <div className="mt-3 rounded-2xl bg-gold-soft/60 p-3.5">
              <div className="mb-1 text-xs font-semibold text-gold-ink">Personal notes</div>
              <p className="whitespace-pre-wrap text-sm">{book.notes}</p>
            </div>
          )}
        </Section>
      )}

      <Section title="Details">
        <Card className="!py-1">
          <dl className="divide-y divide-line/60 text-sm">
            {[
              ['Total pages', book.pages ?? '—'],
              book.format === 'audiobook' ? ['Length', book.durationMin ? fmtHM(book.durationMin) : '—'] : null,
              ['Category', book.category || '—'],
              ['Publisher', book.publisher || '—'],
              ['Year', book.year ?? '—'],
              ['ISBN', book.isbn || '—'],
              ['Added', fmtDate(dayOf(book.createdAt))],
              book.startedAt ? ['Started', fmtDate(dayOf(book.startedAt))] : null,
              book.finishedAt ? ['Finished', fmtDate(dayOf(book.finishedAt))] : null,
              ['Collections', cols.length ? cols.map((c) => c.name).join(', ') : '—'],
            ]
              .filter((x): x is [string, string | number] => !!x)
              .map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-2.5">
                  <dt className="text-muted">{k}</dt>
                  <dd className="text-right">{v}</dd>
                </div>
              ))}
          </dl>
        </Card>
      </Section>

      <Section title="Reading history">
        {history.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line px-4 py-5 text-center text-sm text-muted">Progress updates and reading sessions for this book will be listed here.</p>
        ) : (
          <Card className="!py-1">
            <ul className="divide-y divide-line/60">
              {(showAllHistory ? history : history.slice(0, 6)).map((h) => (
                <li key={h.key} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className={cx('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', h.kind === 'session' ? 'bg-accent-soft text-accent-strong' : 'bg-gold-soft text-gold-ink')}>
                    {h.kind === 'session' ? <Timer size={15} /> : <TrendingUp size={15} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    {h.kind === 'session' ? (
                      <>
                        <div>
                          Read {fmtMinutes(h.s.durationSec / 60)}
                          {h.s.pagesRead ? ` · ${h.s.pagesRead} pages` : ''}
                        </div>
                        <div className="text-xs text-muted">{fmtWhen(h.s.startedAt)}</div>
                        {h.s.note && <div className="mt-0.5 line-clamp-2 text-xs italic text-muted">{h.s.note}</div>}
                      </>
                    ) : (
                      <>
                        <div>{h.e.unit === 'page' ? `Page ${h.e.from} → ${h.e.to}` : `${h.e.from} → ${h.e.to} min`}</div>
                        <div className="text-xs text-muted">{fmtWhen(h.e.createdAt)}</div>
                      </>
                    )}
                  </div>
                  {h.kind === 'progress' && (
                    <IconButton
                      label="Delete this progress entry"
                      className="h-10 w-10 text-muted"
                      onClick={async () => {
                        if (await confirmDialog({ title: 'Delete this entry?', text: 'It will no longer count toward your statistics. Your current position stays the same.', confirm: 'Delete', danger: true })) deleteProgressEntry(h.e.id)
                      }}
                    >
                      <Trash2 size={16} />
                    </IconButton>
                  )}
                </li>
              ))}
            </ul>
            {history.length > 6 && (
              <Button variant="ghost" className="mb-1 w-full" onClick={() => setShowAllHistory(!showAllHistory)}>
                {showAllHistory ? 'Show less' : `Show all ${history.length}`}
              </Button>
            )}
          </Card>
        )}
      </Section>

      <ProgressSheet book={book} open={progressOpen} onClose={() => setProgressOpen(false)} />
      <ActionSheet
        open={menu}
        onClose={() => setMenu(false)}
        title={book.title}
        actions={[
          { label: 'Edit book', icon: <Edit3 size={18} />, onClick: () => nav(`/book/${book.id}/edit`) },
          { label: 'Change reading status', icon: <CheckCircle2 size={18} />, onClick: () => setStatusSheet(true) },
          { label: 'Collections', icon: <Layers size={18} />, onClick: () => setColSheet(true) },
          { label: book.status === 'completed' ? 'Rating & review' : 'Rate this book', icon: <Star size={18} />, onClick: () => nav(`/book/${book.id}/review`) },
          { label: 'Delete book', icon: <Trash2 size={18} />, danger: true, onClick: remove },
        ]}
      />
      <Sheet open={statusSheet} onClose={() => setStatusSheet(false)} title="Reading status">
        <div role="radiogroup" className="flex flex-col gap-1">
          {READING_STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={book.status === s}
              onClick={async () => {
                setStatusSheet(false)
                if (s === 'completed') return markCompleted()
                await setStatus(book.id, s)
              }}
              className={cx('flex min-h-12 items-center justify-between rounded-xl px-3 text-left', book.status === s ? 'bg-accent-soft font-semibold text-accent-strong' : 'active:bg-surface-2')}
            >
              {STATUS_LABEL[s]}
              {book.status === s && <CheckCircle2 size={18} />}
            </button>
          ))}
        </div>
      </Sheet>
      <Sheet open={colSheet} onClose={() => setColSheet(false)} title="Collections" footer={<Button variant="secondary" className="flex-1" onClick={() => (setColSheet(false), nav('/collections'))}>Manage collections</Button>}>
        <p className="mb-3 text-sm text-muted">Want to Read, Currently Reading, Completed and Favorites update automatically.</p>
        <div className="flex flex-wrap gap-2">
          {data.collections.map((c) => (
            <Chip key={c.id} active={c.bookIds.includes(book.id)} onClick={() => setInCollection(c.id, book.id, !c.bookIds.includes(book.id))}>
              {c.name}
            </Chip>
          ))}
          {data.collections.length === 0 && <p className="text-sm text-muted">No collections yet.</p>}
        </div>
      </Sheet>
    </Page>
  )
}
