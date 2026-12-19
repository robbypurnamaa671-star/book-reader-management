import { BookCheck, BookOpen, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Clock, FileText, Library, Plus, Timer, TrendingUp } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { BarChart } from '../../components/BarChart'
import { Card, Empty, IconButton, Page, Section, Stat } from '../../components/ui'
import { bookById, useData } from '../../services/store'
import { fmtMinutes, fmtWhen } from '../../utils/date'
import {
  activeYears, activityOverTime, booksCompletedPerMonth, minutesPerWeek, pagesPerMonth, recentActivity, topGenres, totals, yearSummary,
} from '../../utils/stats'

const n = (v: number) => v.toLocaleString('en-GB')

export default function InsightsScreen() {
  const data = useData()
  const nav = useNavigate()
  const t = useMemo(() => totals(data), [data])
  const years = useMemo(() => activeYears(data), [data])
  const [yi, setYi] = useState(0)
  const year = years[Math.min(yi, years.length - 1)]
  const ys = useMemo(() => yearSummary(data, year), [data, year])
  const completedM = useMemo(() => booksCompletedPerMonth(data), [data])
  const pagesM = useMemo(() => pagesPerMonth(data), [data])
  const weekly = useMemo(() => minutesPerWeek(data), [data])
  const daily = useMemo(() => activityOverTime(data, 30), [data])
  const genres = useMemo(() => topGenres(data), [data])
  const recent = useMemo(() => recentActivity(data, 8), [data])
  const hasHistory = data.sessions.length > 0 || data.progress.length > 0 || t.completed > 0

  return (
    <Page title="Insights" subtitle="From your own reading records" actions={<IconButton label="Reading calendar" onClick={() => nav('/calendar')}><CalendarDays size={22} /></IconButton>}>
      {data.books.length === 0 ? (
        <Empty icon={<TrendingUp size={32} />} title="No insights yet" text="Add books and record your reading. Your statistics will grow from your real activity." />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            <Stat label="Books added" value={n(t.books)} icon={<Library size={14} />} />
            <Stat label="Completed" value={n(t.completed)} icon={<CheckCircle2 size={14} />} />
            <Stat label="Pages read" value={n(t.pages)} icon={<FileText size={14} />} sub="From logged progress" />
            <Stat label="Reading time" value={t.minutes >= 60 ? `${(t.minutes / 60).toFixed(1)} h` : fmtMinutes(t.minutes)} icon={<Clock size={14} />} sub={`${t.sessions} session${t.sessions === 1 ? '' : 's'}`} />
            <Stat label="Reading now" value={t.reading} icon={<BookOpen size={14} />} />
            <Stat label="Avg session" value={t.sessions ? fmtMinutes(t.avgSessionMin) : '—'} icon={<Timer size={14} />} />
          </div>

          {!hasHistory && (
            <Card className="mt-5">
              <p className="text-sm text-muted">Charts appear once you update a book's progress or record a reading session. Nothing here is estimated: only what you log is counted.</p>
            </Card>
          )}

          <Section title="Year in reading" className="mt-6">
            <Card>
              <div className="mb-3 flex items-center justify-between">
                <IconButton label="Previous year" disabled={yi >= years.length - 1} onClick={() => setYi(yi + 1)}>
                  <ChevronLeft size={20} />
                </IconButton>
                <span className="serif text-xl font-semibold">{year}</span>
                <IconButton label="Next year" disabled={yi === 0} onClick={() => setYi(yi - 1)}>
                  <ChevronRight size={20} />
                </IconButton>
              </div>
              <dl className="grid grid-cols-3 gap-2 text-center">
                {[
                  ['Finished', n(ys.completed)],
                  ['Pages', n(ys.pages)],
                  ['Hours', (ys.minutes / 60).toFixed(1)],
                  ['Sessions', n(ys.sessions)],
                  ['Books added', n(ys.added)],
                  ['Avg / book', ys.completed && ys.pages ? n(Math.round(ys.pages / ys.completed)) + ' p' : '—'],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-surface-2 py-2.5">
                    <dd className="font-semibold tabular-nums">{v}</dd>
                    <dt className="text-[0.6875rem] text-muted">{k}</dt>
                  </div>
                ))}
              </dl>
            </Card>
          </Section>

          {hasHistory && (
            <>
              <Section title="Books completed per month">
                <Card>
                  <BarChart title="Books completed per month, last 12 months" data={completedM} unit="books" labelEvery={2} />
                </Card>
              </Section>
              <Section title="Pages read per month">
                <Card>
                  <BarChart title="Pages read per month, last 12 months" data={pagesM} unit="pages" labelEvery={2} format={n} />
                </Card>
              </Section>
              <Section title="Reading time per week">
                <Card>
                  <BarChart title="Reading minutes per week, last 8 weeks" data={weekly} unit="minutes" labelEvery={2} color="var(--chart-2)" />
                </Card>
              </Section>
              <Section title="Reading activity · last 30 days">
                <Card>
                  <BarChart title="Pages read per day, last 30 days" data={daily} unit="pages" labelEvery={7} height={110} />
                </Card>
              </Section>
            </>
          )}

          <Section title="Most read genres">
            {genres.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-line p-4 text-center text-sm text-muted">Give your books a category to see your favourite genres.</p>
            ) : (
              <Card>
                <ul className="flex flex-col gap-3">
                  {genres.map((g) => (
                    <li key={g.name}>
                      <div className="mb-1 flex justify-between text-sm">
                        <span>{g.name}</span>
                        <span className="tabular-nums text-muted">{g.count}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-surface-2">
                        <div className="h-full rounded-full bg-accent" style={{ width: `${(g.count / genres[0].count) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-muted">Books you are reading or have read, on hold or abandoned.</p>
              </Card>
            )}
          </Section>

          <Section title="Recent activity" action={<button type="button" onClick={() => nav('/calendar')} className="min-h-8 text-sm font-medium text-accent-strong">Calendar</button>}>
            <Card className="!py-1">
              <ul className="divide-y divide-line/60">
                {recent.map((r) => {
                  const b = bookById(r.bookId)
                  const icon = r.kind === 'session' ? <Timer size={15} /> : r.kind === 'progress' ? <TrendingUp size={15} /> : r.kind === 'finished' ? <BookCheck size={15} /> : <Plus size={15} />
                  const text =
                    r.kind === 'session'
                      ? `Read ${fmtMinutes(r.minutes)}${r.pages ? `, ${r.pages} pages` : ''}`
                      : r.kind === 'progress'
                        ? r.unit === 'page' ? `Moved to page ${r.to}` : `Listened to ${r.to} min`
                        : r.kind === 'finished' ? 'Finished' : 'Added to library'
                  return (
                    <li key={r.id}>
                      <button type="button" onClick={() => b && nav(`/book/${b.id}`)} className="flex w-full items-center gap-3 py-2.5 text-left text-sm">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-strong">{icon}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate">
                            {text} · <span className="serif font-semibold">{b?.title}</span>
                          </span>
                          <span className="block text-xs text-muted">{fmtWhen(r.at)}</span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </Card>
          </Section>
        </>
      )}
    </Page>
  )
}
