// Reading goal progress, computed from stored data only.
import type { AppData, ReadingGoal } from '../types/models'
import { addDays, dayOf, endOfMonth, startOfMonth, startOfWeek, todayISO } from './date'

export interface GoalWindow {
  start: string
  end: string
}

/** The calendar window a goal is measured over, for the date `today`. */
export function goalWindow(g: Pick<ReadingGoal, 'period' | 'startDate' | 'endDate'>, today = todayISO()): GoalWindow {
  switch (g.period) {
    case 'day':
      return { start: today, end: today }
    case 'week': {
      const s = startOfWeek(today)
      return { start: s, end: addDays(s, 6) }
    }
    case 'month':
      return { start: startOfMonth(today), end: endOfMonth(today) }
    case 'year':
      return { start: today.slice(0, 4) + '-01-01', end: today.slice(0, 4) + '-12-31' }
    case 'range':
      return { start: g.startDate, end: g.endDate }
  }
}

export interface GoalProgress {
  current: number
  target: number
  remaining: number
  pct: number
  done: boolean
  window: GoalWindow
  /** Days left until the window ends, including today; 0 after it ended. */
  daysLeft: number
  ended: boolean
  notStarted: boolean
  unit: string
}

export function goalUnit(g: Pick<ReadingGoal, 'metric' | 'unitLabel' | 'target'>, n = g.target): string {
  const one = n === 1
  if (g.metric === 'books') return one ? 'book' : 'books'
  if (g.metric === 'pages') return one ? 'page' : 'pages'
  if (g.metric === 'minutes') return one ? 'minute' : 'minutes'
  return g.unitLabel || (one ? 'step' : 'steps')
}

/** Amount achieved for a metric inside [start, end] (inclusive local dates). */
export function measure(data: AppData, metric: ReadingGoal['metric'], w: GoalWindow): number {
  const inW = (d: string) => d >= w.start && d <= w.end
  if (metric === 'books') return data.books.filter((b) => b.status === 'completed' && b.finishedAt && inW(dayOf(b.finishedAt))).length
  if (metric === 'pages') return data.progress.reduce((s, e) => s + (e.unit === 'page' && inW(e.date) ? Math.max(0, e.to - e.from) : 0), 0)
  if (metric === 'minutes') return Math.floor(data.sessions.reduce((s, x) => s + (inW(x.date) ? x.durationSec : 0), 0) / 60)
  return 0
}

export function goalProgress(g: ReadingGoal, data: AppData, today = todayISO()): GoalProgress {
  const window = goalWindow(g, today)
  const current = g.metric === 'custom' ? g.manualProgress : measure(data, g.metric, window)
  const target = g.target
  const remaining = Math.max(0, target - current)
  const pct = Math.min(100, Math.floor((current / target) * 100))
  const ended = today > window.end
  const notStarted = today < window.start
  const daysLeft = ended ? 0 : Math.round((Date.UTC(+window.end.slice(0, 4), +window.end.slice(5, 7) - 1, +window.end.slice(8, 10)) - Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10))) / 86400000) + 1
  return { current, target, remaining, pct, done: current >= target, window, daysLeft, ended, notStarted, unit: goalUnit(g, remaining) }
}

/** A short, pressure-free description of the goal. */
export function describeGoal(g: ReadingGoal): string {
  if (g.title) return g.title
  const u = goalUnit(g)
  switch (g.period) {
    case 'day':
      return `Read ${g.target} ${u} every day`
    case 'week':
      return `${g.metric === 'books' ? 'Finish' : 'Read'} ${g.target} ${u} each week`
    case 'month':
      return `${g.metric === 'books' ? 'Finish' : 'Read'} ${g.target} ${u} each month`
    case 'year':
      return `Read ${g.target} ${u} this year`
    case 'range':
      return `${g.metric === 'custom' ? 'Complete' : 'Read'} ${g.target} ${u}`
  }
}

/** Gentle status line. Never guilt-inducing. */
export function goalMessage(p: GoalProgress, paused: boolean): string {
  if (paused) return 'Paused. Resume whenever it suits you.'
  if (p.notStarted) return 'Starts soon.'
  if (p.done) return 'Reached. Lovely work.'
  if (p.ended) return 'This period has ended. A new one is always possible.'
  if (p.current === 0) return 'Any amount counts. Start whenever you like.'
  return `${p.remaining} ${p.unit} to go.`
}
