import { QUOTES } from './labels'

export function greeting(now = new Date()): string {
  const h = now.getHours()
  if (h < 5) return 'Good night'
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

/** One line per day, stable across the day. */
export function dailyQuote(now = new Date()): string {
  const day = Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 86400000)
  return QUOTES[day % QUOTES.length]
}
