import { BookPlus, ChevronRight, LayoutGrid, NotebookPen, Play, Plus, Settings, Target, Timer, TrendingUp } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { BookCover, BookPicker } from '../../components/books'
import { Button, Card, IconButton, ProgressBar, Section } from '../../components/ui'
import { startSession, useActive, useData, usePrefs } from '../../services/store'
import { toast } from '../../services/toast'
import type { Book } from '../../types/models'
import { addDays, fmtLong, fmtMinutes, todayISO } from '../../utils/date'
import { describeGoal, goalProgress } from '../../utils/goals'
import { dailyQuote, greeting } from '../../utils/greeting'
import { bookProgress } from '../../utils/progress'
import { continueBook, dailyActivity } from '../../utils/stats'
import { cx } from '../../utils/util'
import { ProgressSheet } from '../reading-progress/ProgressSheet'

const wd = new Intl.DateTimeFormat('en-GB', { weekday: 'narrow' })

export default function HomeScreen() {
  const data = useData()
  const prefs = usePrefs()
  const active = useActive()
  const nav = useNavigate()
  const [progressBook, setProgressBook] = useState<Book | null>(null)
  const [picker, setPicker] = useState(false)
  const today = todayISO()
  const current = continueBook(data.books)
  const otherReading = data.books.filter((b) => b.status === 'reading' && b.id !== current?.id)
  const counts = useMemo(
    () => ({
      total: data.books.length,
      reading: data.books.filter((b) => b.status === 'reading').length,
      completed: data.books.filter((b) => b.status === 'completed').length,
      want: data.books.filter((b) => b.status === 'want').length,
    }),
    [data.books],
  )
  const week = useMemo(() => {
    const from = addDays(today, -6)
    const act = dailyActivity(data, from, today)
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays(from, i)
      const a = act.get(d)
      return { date: d, pages: a?.pages ?? 0, minutes: a?.minutes ?? 0 }
    })
  }, [data, today])
  const todayAct = week[6]
  const goal = data.goals.find((g) => !g.paused)
  const recent = useMemo(
    () => [...data.books].sort((a, b) => (b.lastActivityAt || b.updatedAt).localeCompare(a.lastActivityAt || a.updatedAt)).slice(0, 8),
    [data.books],
  )
  const name = prefs.readerName || 'Reader'
  const startFor = (b: Book) => {
    if (active) return nav('/session')
    if (startSession(b.id)) nav('/session')
    else toast('Could not start the session.', 'error')
  }
  const p = current ? bookProgress(current) : null
  const maxPages = Math.max(1, ...week.map((d) => d.pages))

  return (
    <div className="min-h-full pb-32">
      <header className="pt-safe">
        <div className="mx-auto flex max-w-3xl items-start gap-2 px-4 pt-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted">{fmtLong()}</p>
            <h1 className="serif mt-1 text-[1.75rem] font-semibold leading-tight">
              {greeting()}, {name}.
            </h1>
            <p className="mt-1 text-sm italic text-muted">{dailyQuote()}</p>
          </div>
          <IconButton label="More" onClick={() => nav('/more')}>
            <LayoutGrid size={22} />
          </IconButton>
          <IconButton label="Settings" onClick={() => nav('/settings')}>
            <Settings size={22} />
          </IconButton>
        </div>
      </header>

      <main className="anim-page mx-auto max-w-3xl px-4 pt-5">
        {current && p ? (
          <section aria-labelledby="cont" className="hero card-shadow mb-6 rounded-[28px] p-5">
            <h2 id="cont" className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#c5a46d]">
              Continue reading
            </h2>
            <div className="flex gap-4">
              <button type="button" onClick={() => nav(`/book/${current.id}`)} aria-label={`Open ${current.title}`}>
                <BookCover book={current} size="md" className="w-24" />
              </button>
              <div className="min-w-0 flex-1">
                <button type="button" onClick={() => nav(`/book/${current.id}`)} className="text-left">
                  <div className="serif line-clamp-3 text-xl font-semibold leading-snug">{current.title}</div>
                </button>
                {current.author && <div className="mt-0.5 truncate text-sm text-[#f5f1e8]/75">{current.author}</div>}
                {p.pct !== null ? (
                  <>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuenow={p.pct} aria-valuemin={0} aria-valuemax={100} aria-label="Reading progress">
                      <div className="bar-fill h-full rounded-full bg-[#c5a46d]" style={{ width: `${Math.max(p.pct ? 3 : 0, p.pct)}%` }} />
                    </div>
                    <div className="mt-1.5 flex justify-between text-xs text-[#f5f1e8]/80">
                      <span className="font-semibold text-[#f5f1e8]">{p.pct}%</span>
                      <span>{p.label}</span>
                    </div>
                  </>
                ) : (
                  <p className="mt-3 text-sm text-[#f5f1e8]/80">{p.label}</p>
                )}
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setProgressBook(current)} className="min-h-12 rounded-2xl bg-white/12 text-sm font-semibold active:bg-white/20">
                Update progress
              </button>
              <button type="button" onClick={() => startFor(current)} className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#c5a46d] text-sm font-semibold text-[#1c2a24] active:opacity-90">
                {active ? <Timer size={17} /> : <Play size={17} fill="currentColor" />}
                {active ? 'Open session' : 'Start session'}
              </button>
            </div>
          </section>
        ) : data.books.length === 0 ? (
          <section className="mb-6 rounded-[28px] border border-dashed border-line bg-surface px-6 py-9 text-center">
            <BookPlus size={40} strokeWidth={1.4} className="mx-auto text-gold" />
            <h2 className="serif mt-3 text-xl font-semibold">Your bookshelf is waiting.</h2>
            <p className="mt-1 text-sm text-muted">Add your first book to get started.</p>
            <Button variant="primary" className="mt-5" icon={<Plus size={18} />} onClick={() => nav('/book/new')}>
              Add a book
            </Button>
          </section>
        ) : (
          <Card className="mb-6">
            <h2 className="serif text-lg font-semibold">Nothing in progress</h2>
            <p className="mt-1 text-sm text-muted">{counts.want ? `${counts.want} book${counts.want > 1 ? 's are' : ' is'} waiting on your shelf. Pick your next read.` : 'Choose a book from your library to start reading.'}</p>
            <Button variant="primary" className="mt-4" onClick={() => setPicker(true)}>
              Choose a book to start
            </Button>
          </Card>
        )}

        {otherReading.length > 0 && (
          <Section title="Also reading">
            <div className="flex flex-col gap-2">
              {otherReading.slice(0, 3).map((b) => {
                const bp = bookProgress(b)
                return (
                  <Card key={b.id} className="flex items-center gap-3 !p-3">
                    <button type="button" onClick={() => nav(`/book/${b.id}`)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                      <BookCover book={b} size="xs" />
                      <div className="min-w-0 flex-1">
                        <div className="serif truncate font-semibold">{b.title}</div>
                        {bp.pct !== null && <ProgressBar pct={bp.pct} className="mt-1.5 h-1.5" />}
                      </div>
                    </button>
                    <Button size="sm" variant="secondary" onClick={() => setProgressBook(b)}>
                      {bp.pct !== null ? `${bp.pct}%` : 'Update'}
                    </Button>
                  </Card>
                )
              })}
            </div>
          </Section>
        )}

        <Section title="Quick actions">
          <div className="grid grid-cols-4 gap-2">
            {[
              { label: 'Add book', icon: BookPlus, on: () => nav('/book/new') },
              { label: 'Add note', icon: NotebookPen, on: () => nav('/notes/new') },
              { label: 'Sessions', icon: Timer, on: () => nav('/sessions') },
              { label: 'Insights', icon: TrendingUp, on: () => nav('/insights') },
            ].map(({ label, icon: Icon, on }) => (
              <button key={label} type="button" onClick={on} className="card-shadow flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border border-line/70 bg-surface text-xs font-medium active:scale-[0.97]">
                <Icon size={22} strokeWidth={1.7} className="text-accent-strong" />
                {label}
              </button>
            ))}
          </div>
        </Section>

        {data.books.length > 0 && (
          <Section title="Today">
            <Card>
              <div className="flex items-end justify-between gap-3">
                <div>
                  <div className="text-2xl font-semibold tabular-nums">
                    {todayAct.pages} <span className="text-sm font-normal text-muted">pages</span>
                  </div>
                  <div className="text-sm text-muted">{todayAct.minutes ? fmtMinutes(todayAct.minutes) + ' of reading' : 'No reading session yet today'}</div>
                </div>
                <div className="flex h-14 items-end gap-1.5" role="img" aria-label={`Pages over the last 7 days: ${week.map((d) => d.pages).join(', ')}`}>
                  {week.map((d) => (
                    <div key={d.date} className="flex w-5 flex-col items-center gap-1">
                      <div className={cx('w-2.5 rounded-t-[4px]', d.pages ? 'bg-accent' : 'bg-line')} style={{ height: d.pages ? Math.max(5, (d.pages / maxPages) * 36) : 3 }} />
                      <span className={cx('text-[0.625rem]', d.date === today ? 'font-bold text-ink' : 'text-muted')}>{wd.format(new Date(d.date + 'T12:00'))}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </Section>
        )}

        {data.books.length > 0 && (
          <Section title="My library">
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: 'Books', value: counts.total, to: '/library' },
                { label: 'Reading', value: counts.reading, to: '/library?status=reading' },
                { label: 'Completed', value: counts.completed, to: '/library?status=completed' },
                { label: 'To read', value: counts.want, to: '/library?status=want' },
              ].map((s) => (
                <button key={s.label} type="button" onClick={() => nav(s.to)} className="rounded-2xl border border-line/70 bg-surface px-1 py-3 text-center active:bg-surface-2">
                  <div className="text-xl font-semibold tabular-nums">{s.value}</div>
                  <div className="text-[0.6875rem] text-muted">{s.label}</div>
                </button>
              ))}
            </div>
          </Section>
        )}

        <Section title="Reading goal" action={<button type="button" onClick={() => nav('/goals')} className="min-h-8 text-sm font-medium text-accent-strong">{goal ? 'All goals' : 'Set a goal'}</button>}>
          {goal ? (
            (() => {
              const gp = goalProgress(goal, data)
              return (
                <Card onClick={() => nav('/goals')}>
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-soft text-gold-ink">
                      <Target size={20} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{describeGoal(goal)}</div>
                      <div className="text-xs text-muted">
                        {gp.current} of {gp.target} · {gp.done ? 'reached' : `${gp.remaining} to go`}
                      </div>
                    </div>
                    <span className="text-sm font-semibold tabular-nums">{gp.pct}%</span>
                  </div>
                  <ProgressBar pct={gp.pct} className="mt-3" tone={gp.done ? 'good' : 'accent'} />
                </Card>
              )
            })()
          ) : (
            <Card onClick={() => nav('/goals')}>
              <div className="flex items-center gap-3 text-sm text-muted">
                <Target size={20} className="text-gold" />
                <span className="flex-1">A gentle target, like 12 books this year or 20 pages a day.</span>
                <ChevronRight size={18} />
              </div>
            </Card>
          )}
        </Section>

        {recent.length > 0 && (
          <Section title="Recently updated" action={<button type="button" onClick={() => nav('/library')} className="min-h-8 text-sm font-medium text-accent-strong">Library</button>}>
            <div className="no-scrollbar -mx-4 flex gap-3.5 overflow-x-auto px-4 pb-2">
              {recent.map((b) => (
                <button key={b.id} type="button" onClick={() => nav(`/book/${b.id}`)} className="w-24 shrink-0 text-left" aria-label={b.title}>
                  <BookCover book={b} size="lg" />
                  <div className="serif mt-1.5 line-clamp-2 text-xs font-semibold leading-snug">{b.title}</div>
                </button>
              ))}
            </div>
          </Section>
        )}
      </main>
      <ProgressSheet book={progressBook ? data.books.find((b) => b.id === progressBook.id) ?? null : null} open={!!progressBook} onClose={() => setProgressBook(null)} />
      <BookPicker
        open={picker}
        onClose={() => setPicker(false)}
        books={data.books.filter((b) => b.status !== 'completed')}
        title="Start reading"
        onPick={(b) => startFor(b)}
      />
    </div>
  )
}
