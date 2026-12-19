// Typed data models. Every stored record has an id, createdAt and updatedAt (ISO timestamps).

export const BOOK_FORMATS = ['physical', 'pdf', 'epub', 'audiobook', 'other'] as const
export type BookFormat = (typeof BOOK_FORMATS)[number]

export const READING_STATUSES = ['want', 'reading', 'completed', 'onhold', 'abandoned'] as const
export type ReadingStatus = (typeof READING_STATUSES)[number]

/** How progress is measured for a book. */
export type ProgressMode = 'pages' | 'time' | 'manual'

export interface BaseRecord {
  id: string
  createdAt: string
  updatedAt: string
}

export interface Book extends BaseRecord {
  title: string
  author: string
  /** Key of the cover image blob in the `covers` store, or '' for none. */
  coverId: string
  category: string
  /** Total pages, or null when unknown. */
  pages: number | null
  publisher: string
  year: number | null
  isbn: string
  format: BookFormat
  status: ReadingStatus
  /** 0 = not rated, 1–5 stars. */
  rating: number
  description: string
  notes: string
  favorite: boolean
  /** Page-based progress: the last page read. */
  currentPage: number
  /** Audiobook length in minutes (null = unknown). */
  durationMin: number | null
  /** Audiobook position in minutes. */
  currentMin: number
  /** Measure audiobooks by time instead of pages. */
  progressMode: ProgressMode
  startedAt: string
  finishedAt: string
  lastActivityAt: string
}

/** One change of reading position. Pages read are counted from these entries only. */
export interface ProgressEntry extends BaseRecord {
  bookId: string
  unit: 'page' | 'minute'
  from: number
  to: number
  /** Local calendar date the reading happened on (YYYY-MM-DD). */
  date: string
  sessionId: string
}

export interface ReadingSession extends BaseRecord {
  bookId: string
  startedAt: string
  endedAt: string
  /** Local date the session started (YYYY-MM-DD). */
  date: string
  durationSec: number
  startPage: number | null
  endPage: number | null
  pagesRead: number
  note: string
}

export const GOAL_METRICS = ['books', 'pages', 'minutes', 'custom'] as const
export type GoalMetric = (typeof GOAL_METRICS)[number]
export const GOAL_PERIODS = ['day', 'week', 'month', 'year', 'range'] as const
export type GoalPeriod = (typeof GOAL_PERIODS)[number]

export interface ReadingGoal extends BaseRecord {
  title: string
  metric: GoalMetric
  period: GoalPeriod
  target: number
  /** For period = range (and optional deadline for custom goals). */
  startDate: string
  endDate: string
  /** Units for a custom goal ("essays", "chapters"…). */
  unitLabel: string
  /** Manual progress for custom goals. */
  manualProgress: number
  paused: boolean
}

export const NOTE_TYPES = ['note', 'quote'] as const
export type NoteType = (typeof NOTE_TYPES)[number]

export interface ReadingNote extends BaseRecord {
  bookId: string
  type: NoteType
  title: string
  content: string
  page: number | null
  tags: string[]
  favorite: boolean
}

/** A named list of books. Books are referenced by id, never copied. */
export interface ReadingCollection extends BaseRecord {
  name: string
  description: string
  bookIds: string[]
}

export interface BookReview extends BaseRecord {
  bookId: string
  liked: string
  learned: string
  recommend: 'yes' | 'no' | 'maybe' | ''
  review: string
}

export const PRIORITIES = ['high', 'medium', 'low'] as const
export type Priority = (typeof PRIORITIES)[number]

/** A book saved for later: a personal wishlist entry. */
export interface Recommendation extends BaseRecord {
  title: string
  author: string
  source: string
  reason: string
  priority: Priority
  /** Set when the entry was moved into the library. */
  bookId: string
}

export const REMINDER_KINDS = ['read', 'continue', 'goal'] as const
export type ReminderKind = (typeof REMINDER_KINDS)[number]

export interface ReadingReminder extends BaseRecord {
  kind: ReminderKind
  /** HH:MM local time. */
  time: string
  /** Days of week, 0 = Sunday … 6 = Saturday. */
  days: number[]
  enabled: boolean
  message: string
}

export interface Category extends BaseRecord {
  name: string
}

/** Cover image stored as a Blob, keyed by Book.coverId. Not loaded into memory with the rest. */
export interface CoverRecord {
  id: string
  blob: Blob
  type: string
  updatedAt: string
}

export const COLLECTIONS = ['books', 'progress', 'sessions', 'goals', 'notes', 'collections', 'reviews', 'wishlist', 'reminders', 'categories'] as const
export type CollectionName = (typeof COLLECTIONS)[number]

export interface AppData {
  books: Book[]
  progress: ProgressEntry[]
  sessions: ReadingSession[]
  goals: ReadingGoal[]
  notes: ReadingNote[]
  collections: ReadingCollection[]
  reviews: BookReview[]
  wishlist: Recommendation[]
  reminders: ReadingReminder[]
  categories: Category[]
}

export type LibrarySort = 'recent' | 'title' | 'author' | 'progress' | 'updated'

export interface UserPreferences {
  theme: 'system' | 'light' | 'dark'
  fontSize: 'small' | 'default' | 'large' | 'xlarge'
  reducedMotion: boolean
  onboarded: boolean
  readerName: string
  libraryView: 'grid' | 'list'
  librarySort: LibrarySort
  /** Default collections are created once; this records that it happened. */
  seeded: boolean
}

/** The reading session in progress, kept in localStorage so it survives restarts. Wall-clock based. */
export interface ActiveSession {
  id: string
  bookId: string
  startedAt: number
  /** Milliseconds counted before the current run segment. */
  accumulatedMs: number
  /** Wall-clock start of the current run segment, or null while paused. */
  runningSince: number | null
  startPage: number | null
  startMin: number | null
}
