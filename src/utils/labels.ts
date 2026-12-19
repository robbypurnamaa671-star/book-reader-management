import type { BookFormat, GoalMetric, GoalPeriod, Priority, ReadingStatus, ReminderKind } from '../types/models'

export const FORMAT_LABEL: Record<BookFormat, string> = {
  physical: 'Physical book',
  pdf: 'PDF',
  epub: 'EPUB',
  audiobook: 'Audiobook',
  other: 'Other',
}

export const STATUS_LABEL: Record<ReadingStatus, string> = {
  want: 'Want to Read',
  reading: 'Currently Reading',
  completed: 'Completed',
  onhold: 'On Hold',
  abandoned: 'Abandoned',
}

export const STATUS_SHORT: Record<ReadingStatus, string> = {
  want: 'To read',
  reading: 'Reading',
  completed: 'Completed',
  onhold: 'On hold',
  abandoned: 'Abandoned',
}

export const METRIC_LABEL: Record<GoalMetric, string> = { books: 'Books', pages: 'Pages', minutes: 'Minutes', custom: 'Custom' }
export const PERIOD_LABEL: Record<GoalPeriod, string> = { day: 'Every day', week: 'Every week', month: 'Every month', year: 'This year', range: 'Between dates' }
export const PRIORITY_LABEL: Record<Priority, string> = { high: 'High', medium: 'Medium', low: 'Low' }

export const REMINDER_LABEL: Record<ReminderKind, string> = {
  read: 'Time to read',
  continue: 'Continue your book',
  goal: 'Review your goals',
}
export const REMINDER_DEFAULT_MESSAGE: Record<ReminderKind, string> = {
  read: 'A few quiet pages are waiting for you.',
  continue: 'Pick up where you left off.',
  goal: 'Take a moment to look at your reading goals.',
}

/** Built-in categories. Users can add their own in Settings. */
export const DEFAULT_CATEGORIES = [
  'Fiction', 'Non-fiction', 'Personal Development', 'Business & Finance', 'Philosophy', 'History', 'Science',
  'Biography', 'Education', 'Psychology', 'Religion & Spirituality', 'Poetry', 'Technology', 'Health', 'Children',
]

/** Collections created on first run. Want to Read, Currently Reading, Completed and Favorites are automatic. */
export const DEFAULT_COLLECTIONS = [
  'Recommended by Others', 'Educational', 'Personal Development', 'Business and Finance', 'Fiction', 'Philosophy', 'History',
]

export const QUOTES = [
  'Every page brings you somewhere new.',
  'Read more. Remember more. Enjoy every page.',
  'A chapter a day keeps the noise away.',
  'Slow pages are still pages.',
  'Your next favourite book is already on your shelf.',
  'Stories wait patiently. So can you.',
  'Some books are tasted, some are savoured.',
]
