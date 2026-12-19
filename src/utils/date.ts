// Local calendar helpers. Calendar dates are 'YYYY-MM-DD' strings in the device's
// time zone. Never parse them with new Date(str), which treats them as UTC.

const pad = (n: number) => String(n).padStart(2, '0')

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const todayISO = (now = new Date()) => toISODate(now)

/** Local date of an ISO timestamp. */
export const dayOf = (ts: string) => toISODate(new Date(ts))

export function isISODate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  return toISODate(parseDate(s)) === s
}

export function parseDate(s: string): Date {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(iso: string, n: number): string {
  const d = parseDate(iso)
  d.setDate(d.getDate() + n)
  return toISODate(d)
}

/** Monday of the week containing iso. */
export function startOfWeek(iso: string): string {
  const d = parseDate(iso)
  const dow = (d.getDay() + 6) % 7
  return addDays(iso, -dow)
}

export const startOfMonth = (iso: string) => iso.slice(0, 8) + '01'

export function endOfMonth(iso: string): string {
  const d = parseDate(iso)
  return toISODate(new Date(d.getFullYear(), d.getMonth() + 1, 0))
}

export function addMonths(iso: string, n: number): string {
  const d = parseDate(startOfMonth(iso))
  d.setMonth(d.getMonth() + n)
  return toISODate(d)
}

export function daysBetween(a: string, b: string): number {
  const ua = Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))
  const ub = Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10))
  return Math.round((ub - ua) / 86400000)
}

export function eachDay(from: string, to: string): string[] {
  const out: string[] = []
  for (let d = from; d <= to && out.length < 400; d = addDays(d, 1)) out.push(d)
  return out
}

const dFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const dShort = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const tFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })
const wFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
const mFmt = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' })
const wdFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short' })

export const fmtDate = (iso: string) => dFmt.format(parseDate(iso))
export const fmtShort = (iso: string) => dShort.format(parseDate(iso))
export const fmtMonth = (iso: string) => mFmt.format(parseDate(iso))
export const fmtWeekday = (iso: string) => wdFmt.format(parseDate(iso))
export const fmtTime = (ts: string) => tFmt.format(new Date(ts))
export const fmtLong = (d = new Date()) => wFmt.format(d)

/** "Today, 09:12", "Yesterday, 21:40", "3 Mar 2026, 08:00". */
export function fmtWhen(ts: string, now = new Date()): string {
  const day = dayOf(ts)
  const today = toISODate(now)
  if (day === today) return `Today, ${fmtTime(ts)}`
  if (day === addDays(today, -1)) return `Yesterday, ${fmtTime(ts)}`
  return `${fmtDate(day)}, ${fmtTime(ts)}`
}

/** 75 -> "1 h 15 min", 12 -> "12 min", 0.5 -> "under 1 min". */
export function fmtMinutes(min: number): string {
  const m = Math.round(min)
  if (min > 0 && m < 1) return 'under 1 min'
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const r = m % 60
  return r ? `${h} h ${r} min` : `${h} h`
}

/** Seconds -> "4:05" or "1:02:03". */
export function fmtClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = s % 60
  return h ? `${h}:${pad(m)}:${pad(r)}` : `${m}:${pad(r)}`
}
