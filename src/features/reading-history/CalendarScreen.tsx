import { ChevronLeft, ChevronRight, Timer, TrendingUp } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { BookCover } from '../../components/books'
import { Card, IconButton, Page, Section } from '../../components/ui'
import { bookById, useData } from '../../services/store'
import { addDays, addMonths, endOfMonth, fmtDate, fmtMinutes, fmtMonth, fmtTime, startOfMonth, startOfWeek, todayISO } from '../../utils/date'
import { dailyActivity } from '../../utils/stats'
import { cx } from '../../utils/util'

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

export default function CalendarScreen() {
  const data = useData()
  const nav = useNavigate()
  const today = todayISO()
  const [month, setMonth] = useState(startOfMonth(today))
  const [sel, setSel] = useState(today)
  const first = startOfWeek(month)
  const last = endOfMonth(month)
  const act = useMemo(() => dailyActivity(data, first, addDays(last, 7)), [data, first, last])
  const days = useMemo(() => {
    const out: string[] = []
    for (let d = first; d <= last || out.length % 7; d = addDays(d, 1)) out.push(d)
    return out
  }, [first, last])
  const monthAct = [...act.values()].filter((a) => a.date.startsWith(month.slice(0, 7)))
  const activeDays = monthAct.filter((a) => a.pages || a.minutes).length
  const maxMin = Math.max(1, ...monthAct.map((a) => a.minutes + a.pages))
  const sessions = data.sessions.filter((s) => s.date === sel).sort((a, b) => a.startedAt.localeCompare(b.startedAt))
  const progress = data.progress.filter((p) => p.date === sel && !p.sessionId)
  const selAct = act.get(sel) ?? dailyActivity(data, sel, sel).get(sel)
  const booksOnDay = [...new Set([...sessions.map((s) => s.bookId), ...progress.map((p) => p.bookId)])]

  return (
    <Page title="Reading Calendar" back>
      <Card>
        <div className="mb-2 flex items-center justify-between">
          <IconButton label="Previous month" onClick={() => setMonth(addMonths(month, -1))}>
            <ChevronLeft size={20} />
          </IconButton>
          <div className="text-center">
            <div className="serif text-lg font-semibold">{fmtMonth(month)}</div>
            <div className="text-xs text-muted">{activeDays} reading day{activeDays === 1 ? '' : 's'}</div>
          </div>
          <IconButton label="Next month" disabled={month >= startOfMonth(today)} onClick={() => setMonth(addMonths(month, 1))}>
            <ChevronRight size={20} />
          </IconButton>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center" role="grid" aria-label={fmtMonth(month)}>
          {WEEKDAYS.map((w, i) => (
            <div key={i} className="pb-1 text-[0.6875rem] font-medium text-muted" aria-hidden>
              {w}
            </div>
          ))}
          {days.map((d) => {
            const a = act.get(d)
            const level = a ? (a.minutes + a.pages) / maxMin : 0
            const inMonth = d.startsWith(month.slice(0, 7))
            const future = d > today
            return (
              <button
                key={d}
                type="button"
                disabled={future}
                onClick={() => setSel(d)}
                aria-pressed={sel === d}
                aria-label={`${fmtDate(d)}${a ? `: ${a.pages} pages, ${Math.round(a.minutes)} minutes` : ': no reading'}`}
                className={cx(
                  'relative flex aspect-square min-h-10 items-center justify-center rounded-xl text-sm tabular-nums transition',
                  !inMonth && 'opacity-35',
                  future && 'opacity-25',
                  sel === d ? 'ring-2 ring-gold' : '',
                  d === today && 'font-bold',
                )}
                style={a ? { background: `color-mix(in srgb, var(--c-accent) ${Math.round(20 + level * 65)}%, transparent)`, color: level > 0.45 ? 'var(--c-accent-ink)' : undefined } : undefined}
              >
                {+d.slice(8)}
              </button>
            )
          })}
        </div>
        <div className="mt-3 flex items-center justify-end gap-1.5 text-[0.6875rem] text-muted" aria-hidden>
          Less
          {[20, 45, 70, 85].map((p) => (
            <span key={p} className="h-3 w-3 rounded" style={{ background: `color-mix(in srgb, var(--c-accent) ${p}%, transparent)` }} />
          ))}
          More
        </div>
      </Card>

      <Section title={sel === today ? 'Today' : fmtDate(sel)} className="mt-6">
        {booksOnDay.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line p-5 text-center text-sm text-muted">No reading recorded on this day.</p>
        ) : (
          <>
            <div className="mb-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-surface-2 py-3"><div className="font-semibold">{booksOnDay.length}</div><div className="text-[0.6875rem] text-muted">book{booksOnDay.length > 1 ? 's' : ''}</div></div>
              <div className="rounded-2xl bg-surface-2 py-3"><div className="font-semibold">{fmtMinutes(selAct?.minutes ?? 0)}</div><div className="text-[0.6875rem] text-muted">reading</div></div>
              <div className="rounded-2xl bg-surface-2 py-3"><div className="font-semibold">{selAct?.pages ?? 0}</div><div className="text-[0.6875rem] text-muted">pages</div></div>
            </div>
            <div className="flex flex-col gap-2">
              {sessions.map((s) => {
                const b = bookById(s.bookId)
                return (
                  <Card key={s.id} onClick={() => b && nav(`/book/${b.id}`)} className="flex items-start gap-3 !p-3">
                    {b && <BookCover book={b} size="xs" />}
                    <div className="min-w-0 flex-1">
                      <div className="serif truncate font-semibold">{b?.title}</div>
                      <div className="flex items-center gap-1 text-xs text-muted">
                        <Timer size={12} /> {fmtTime(s.startedAt)} · {fmtMinutes(s.durationSec / 60)}
                        {s.endPage !== null && ` · ${s.pagesRead} pages`}
                      </div>
                      {s.note && <p className="serif mt-1 text-sm italic">{s.note}</p>}
                    </div>
                  </Card>
                )
              })}
              {progress.map((p) => {
                const b = bookById(p.bookId)
                return (
                  <Card key={p.id} onClick={() => b && nav(`/book/${b.id}`)} className="flex items-center gap-3 !p-3">
                    {b && <BookCover book={b} size="xs" />}
                    <div className="min-w-0 flex-1">
                      <div className="serif truncate font-semibold">{b?.title}</div>
                      <div className="flex items-center gap-1 text-xs text-muted">
                        <TrendingUp size={12} /> {p.unit === 'page' ? `Page ${p.from} → ${p.to}` : `${p.from} → ${p.to} min`}
                      </div>
                    </div>
                  </Card>
                )
              })}
            </div>
          </>
        )}
      </Section>
    </Page>
  )
}
