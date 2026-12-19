import { Heart, Search, Star } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { useCoverURL } from '../services/covers'
import type { Book, ReadingStatus } from '../types/models'
import { STATUS_SHORT } from '../utils/labels'
import { bookProgress } from '../utils/progress'
import { cx } from '../utils/util'
import { Badge, Input, ProgressBar, Sheet } from './ui'

const COVER_TONES = ['#203b32', '#4f6b55', '#7a5c2e', '#2f3330', '#3d5a55', '#6b3f3f', '#5a5470', '#8c6d3f']

function hash(s: string) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

const SIZES = {
  xs: 'w-10 rounded-md',
  sm: 'w-14 rounded-lg',
  md: 'w-20 rounded-lg',
  lg: 'w-full rounded-xl',
  xl: 'w-40 rounded-xl',
}

/** Book cover: the user's image, or a typographic cover generated from the title. */
export function BookCover({ book, size = 'md', className }: { book: Pick<Book, 'title' | 'author' | 'coverId'>; size?: keyof typeof SIZES; className?: string }) {
  const url = useCoverURL(book.coverId)
  const tone = COVER_TONES[hash(book.title) % COVER_TONES.length]
  const small = size === 'xs' || size === 'sm'
  return (
    <div className={cx('cover-shadow relative aspect-[2/3] shrink-0 overflow-hidden', SIZES[size], className)} aria-hidden="true">
      {url ? (
        <img src={url} alt="" className="h-full w-full object-cover" draggable={false} />
      ) : (
        <div className="flex h-full w-full flex-col justify-between p-[9%] text-[#f5f1e8]" style={{ background: `linear-gradient(160deg, ${tone} 0%, color-mix(in srgb, ${tone} 75%, black) 100%)` }}>
          <div className="h-px w-1/3 bg-[#c5a46d]/80" />
          {!small ? (
            <div>
              <div className={cx('serif line-clamp-4 font-semibold leading-tight [overflow-wrap:anywhere]', size === 'md' ? 'text-[0.7rem]' : size === 'xl' ? 'text-[1.2rem]' : 'text-[0.9rem]')}>{book.title}</div>
              {book.author && <div className={cx('mt-1 line-clamp-1 opacity-75', size === 'md' ? 'text-[0.55rem]' : 'text-xs')}>{book.author}</div>}
            </div>
          ) : (
            <div className="serif text-center text-base font-semibold">{book.title.trim().charAt(0).toUpperCase()}</div>
          )}
          <div className="h-px w-1/3 self-end bg-[#c5a46d]/80" />
        </div>
      )}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-[6%] bg-gradient-to-r from-black/25 to-transparent" />
    </div>
  )
}

export function Stars({ value, size = 14, className }: { value: number; size?: number; className?: string }) {
  if (!value) return null
  return (
    <span className={cx('inline-flex items-center gap-0.5 text-gold', className)} aria-label={`${value} out of 5 stars`} role="img">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} fill={i <= value ? 'currentColor' : 'none'} strokeWidth={1.6} className={i > value ? 'opacity-40' : ''} />
      ))}
    </span>
  )
}

export function StarInput({ value, onChange, label = 'Rating' }: { value: number; onChange: (v: number) => void; label?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          role="radio"
          aria-checked={value === i}
          aria-label={`${i} star${i > 1 ? 's' : ''}`}
          onClick={() => onChange(value === i ? 0 : i)}
          className="flex h-11 w-11 items-center justify-center rounded-xl text-gold active:bg-surface-2"
        >
          <Star size={26} fill={i <= value ? 'currentColor' : 'none'} strokeWidth={1.6} />
        </button>
      ))}
    </div>
  )
}

const STATUS_TONE: Record<ReadingStatus, 'accent' | 'gold' | 'good' | 'muted' | 'warn'> = {
  want: 'muted', reading: 'accent', completed: 'good', onhold: 'gold', abandoned: 'muted',
}

export function StatusBadge({ status }: { status: ReadingStatus }) {
  return <Badge tone={STATUS_TONE[status]}>{STATUS_SHORT[status]}</Badge>
}

export function BookRow({ book, onClick, right, sub }: { book: Book; onClick: () => void; right?: ReactNode; sub?: ReactNode }) {
  const p = bookProgress(book)
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3.5 rounded-2xl p-2 text-left transition active:bg-surface-2">
      <BookCover book={book} size="sm" />
      <div className="min-w-0 flex-1">
        <div className="serif line-clamp-2 text-[1.02rem] font-semibold leading-snug">{book.title}</div>
        {book.author && <div className="truncate text-sm text-muted">{book.author}</div>}
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <StatusBadge status={book.status} />
          {book.favorite && <Heart size={14} className="text-gold" fill="currentColor" aria-label="Favorite" />}
          <Stars value={book.rating} size={12} />
        </div>
        {sub}
        {book.status === 'reading' && p.pct !== null && (
          <div className="mt-2 flex items-center gap-2">
            <ProgressBar pct={p.pct} className="h-1.5" />
            <span className="shrink-0 text-xs tabular-nums text-muted">{p.pct}%</span>
          </div>
        )}
      </div>
      {right}
    </button>
  )
}

export function BookTile({ book, onClick }: { book: Book; onClick: () => void }) {
  const p = bookProgress(book)
  return (
    <button type="button" onClick={onClick} className="group flex min-w-0 flex-col text-left" aria-label={`${book.title}${book.author ? ', by ' + book.author : ''}, ${STATUS_SHORT[book.status]}`}>
      <div className="relative">
        <BookCover book={book} size="lg" className="transition group-active:scale-[0.97]" />
        {book.favorite && (
          <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/45 text-gold">
            <Heart size={13} fill="currentColor" />
          </span>
        )}
        {book.status === 'reading' && p.pct !== null && (
          <div className="absolute inset-x-1.5 bottom-1.5 h-1 overflow-hidden rounded-full bg-black/40">
            <div className="h-full rounded-full bg-gold" style={{ width: `${Math.max(3, p.pct)}%` }} />
          </div>
        )}
      </div>
      <div className="serif mt-2 line-clamp-2 text-[0.9rem] font-semibold leading-snug">{book.title}</div>
      {book.author && <div className="truncate text-xs text-muted">{book.author}</div>}
    </button>
  )
}

/** Sheet for choosing one book. */
export function BookPicker({
  open, onClose, onPick, books, title = 'Choose a book', empty,
}: {
  open: boolean
  onClose: () => void
  onPick: (b: Book) => void
  books: Book[]
  title?: string
  empty?: ReactNode
}) {
  const [q, setQ] = useState('')
  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    const order: Record<ReadingStatus, number> = { reading: 0, onhold: 1, want: 2, completed: 3, abandoned: 4 }
    return books
      .filter((b) => !s || b.title.toLowerCase().includes(s) || b.author.toLowerCase().includes(s))
      .sort((a, b) => order[a.status] - order[b.status] || (b.lastActivityAt || b.updatedAt).localeCompare(a.lastActivityAt || a.updatedAt))
  }, [books, q])
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {books.length > 6 && (
        <div className="relative mb-2">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title or author" className="pl-10" aria-label="Search books" />
        </div>
      )}
      {list.length === 0 ? (
        <div className="py-8 text-center text-sm text-muted">{books.length ? 'No matching books.' : empty ?? 'Your bookshelf is empty.'}</div>
      ) : (
        <div className="flex flex-col">
          {list.map((b) => (
            <BookRow
              key={b.id}
              book={b}
              onClick={() => {
                onPick(b)
                onClose()
                setQ('')
              }}
            />
          ))}
        </div>
      )}
    </Sheet>
  )
}
