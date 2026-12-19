import { Heart, Layers, LayoutGrid, List, Plus, Search, SlidersHorizontal, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { BookRow, BookTile } from '../../components/books'
import { Button, Chip, Empty, IconButton, Page, Section, Select, Sheet } from '../../components/ui'
import { setPrefs, useData, usePrefs } from '../../services/store'
import { BOOK_FORMATS, READING_STATUSES, type Book, type BookFormat, type LibrarySort, type ReadingStatus } from '../../types/models'
import { FORMAT_LABEL, STATUS_SHORT } from '../../utils/labels'
import { bookProgress } from '../../utils/progress'
import { cx } from '../../utils/util'

const SORTS: { value: LibrarySort; label: string }[] = [
  { value: 'recent', label: 'Recently added' },
  { value: 'updated', label: 'Recently updated' },
  { value: 'title', label: 'Title (A–Z)' },
  { value: 'author', label: 'Author (A–Z)' },
  { value: 'progress', label: 'Reading progress' },
]

export function filterBooks(
  books: Book[],
  f: { q: string; status: ReadingStatus | 'all'; category: string; format: BookFormat | 'all'; favorites: boolean },
  sort: LibrarySort,
): Book[] {
  const q = f.q.trim().toLowerCase()
  const list = books.filter(
    (b) =>
      (!q || b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q) || b.isbn.includes(q)) &&
      (f.status === 'all' || b.status === f.status) &&
      (!f.category || b.category === f.category) &&
      (f.format === 'all' || b.format === f.format) &&
      (!f.favorites || b.favorite),
  )
  const coll = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })
  const by: Record<LibrarySort, (a: Book, b: Book) => number> = {
    recent: (a, b) => b.createdAt.localeCompare(a.createdAt),
    updated: (a, b) => (b.lastActivityAt || b.updatedAt).localeCompare(a.lastActivityAt || a.updatedAt),
    title: (a, b) => coll.compare(a.title, b.title),
    author: (a, b) => coll.compare(a.author || '\uffff', b.author || '\uffff') || coll.compare(a.title, b.title),
    progress: (a, b) => (bookProgress(b).pct ?? -1) - (bookProgress(a).pct ?? -1) || coll.compare(a.title, b.title),
  }
  return list.sort(by[sort])
}

export default function LibraryScreen() {
  const data = useData()
  const prefs = usePrefs()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const status = (READING_STATUSES as readonly string[]).includes(params.get('status') ?? '') ? (params.get('status') as ReadingStatus) : 'all'
  const [q, setQ] = useState('')
  const [category, setCategory] = useState('')
  const [format, setFormat] = useState<BookFormat | 'all'>('all')
  const [favorites, setFavorites] = useState(params.get('fav') === '1')
  const [filters, setFilters] = useState(false)
  const setStatus = (s: ReadingStatus | 'all') => setParams(s === 'all' ? {} : { status: s }, { replace: true })
  const list = useMemo(() => filterBooks(data.books, { q, status, category, format, favorites }, prefs.librarySort), [data.books, q, status, category, format, favorites, prefs.librarySort])
  const categories = useMemo(() => [...new Set(data.books.map((b) => b.category).filter(Boolean))].sort(), [data.books])
  const extra = (category ? 1 : 0) + (format !== 'all' ? 1 : 0) + (favorites ? 1 : 0)
  const grid = prefs.libraryView === 'grid'
  const clear = () => {
    setQ('')
    setCategory('')
    setFormat('all')
    setFavorites(false)
    setStatus('all')
  }

  return (
    <Page
      title="My Bookshelf"
      subtitle={`${data.books.length} book${data.books.length === 1 ? '' : 's'}`}
      actions={
        <>
          <IconButton label={grid ? 'Show as list' : 'Show as grid'} onClick={() => setPrefs({ libraryView: grid ? 'list' : 'grid' })}>
            {grid ? <List size={22} /> : <LayoutGrid size={22} />}
          </IconButton>
          <IconButton label="Collections" onClick={() => nav('/collections')}>
            <Layers size={22} />
          </IconButton>
        </>
      }
    >
      {data.books.length === 0 ? (
        <Empty
          icon={<span className="text-gold"><Plus size={36} /></span>}
          title="Your bookshelf is waiting."
          text="Add your first book to get started. Only a title is needed; the rest can wait."
          action={
            <Button variant="primary" icon={<Plus size={18} />} onClick={() => nav('/book/new')}>
              Add a book
            </Button>
          }
        />
      ) : (
        <>
          <div className="mb-3 flex gap-2">
            <div className="relative flex-1">
              <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search title or author"
                aria-label="Search books by title or author"
                className="min-h-12 w-full rounded-2xl border border-line bg-surface pl-10 pr-10 text-base outline-none placeholder:text-muted/70 focus:border-accent"
              />
              {q && (
                <button type="button" aria-label="Clear search" onClick={() => setQ('')} className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-muted">
                  <X size={18} />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setFilters(true)}
              aria-label={`Filter and sort${extra ? `, ${extra} filter${extra > 1 ? 's' : ''} on` : ''}`}
              className={cx('relative flex h-12 w-12 items-center justify-center rounded-2xl border', extra ? 'border-accent bg-accent-soft text-accent-strong' : 'border-line bg-surface')}
            >
              <SlidersHorizontal size={20} />
              {extra > 0 && <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-gold text-[0.625rem] font-bold text-[#1c2a24]">{extra}</span>}
            </button>
          </div>
          <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4" role="group" aria-label="Reading status">
            <Chip active={status === 'all'} onClick={() => setStatus('all')}>
              All
            </Chip>
            {READING_STATUSES.map((s) => (
              <Chip key={s} active={status === s} onClick={() => setStatus(s)}>
                {STATUS_SHORT[s]} <span className="text-xs opacity-70">{data.books.filter((b) => b.status === s).length}</span>
              </Chip>
            ))}
          </div>
          {list.length === 0 ? (
            <Empty title="No books match" text="Try another search or clear the filters." action={<Button onClick={clear}>Clear filters</Button>} />
          ) : grid ? (
            <div className="grid grid-cols-3 gap-x-3.5 gap-y-5 sm:grid-cols-4 md:grid-cols-5">
              {list.map((b) => (
                <BookTile key={b.id} book={b} onClick={() => nav(`/book/${b.id}`)} />
              ))}
            </div>
          ) : (
            <div className="-mx-2 flex flex-col">
              {list.map((b) => (
                <BookRow key={b.id} book={b} onClick={() => nav(`/book/${b.id}`)} />
              ))}
            </div>
          )}
          <p className="mt-6 text-center text-xs text-muted">
            {list.length} of {data.books.length} shown · {SORTS.find((s) => s.value === prefs.librarySort)?.label}
          </p>
        </>
      )}

      <button
        type="button"
        onClick={() => nav('/book/new')}
        aria-label="Add a book"
        className="fixed bottom-[calc(84px+var(--sab))] right-5 z-20 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-accent-ink shadow-lg active:scale-95"
      >
        <Plus size={26} />
      </button>

      <Sheet open={filters} onClose={() => setFilters(false)} title="Filter and sort" footer={<><Button variant="ghost" onClick={() => { setCategory(''); setFormat('all'); setFavorites(false) }}>Reset</Button><Button variant="primary" className="flex-1" onClick={() => setFilters(false)}>Show {list.length} book{list.length === 1 ? '' : 's'}</Button></>}>
        <Section title="Sort by">
          <Select value={prefs.librarySort} onChange={(v) => setPrefs({ librarySort: v })} options={SORTS} />
        </Section>
        <Section title="Category">
          <div className="flex flex-wrap gap-2">
            <Chip active={!category} onClick={() => setCategory('')}>Any</Chip>
            {categories.map((c) => (
              <Chip key={c} active={category === c} onClick={() => setCategory(c)}>{c}</Chip>
            ))}
            {categories.length === 0 && <p className="text-sm text-muted">No categories used yet.</p>}
          </div>
        </Section>
        <Section title="Format">
          <div className="flex flex-wrap gap-2">
            <Chip active={format === 'all'} onClick={() => setFormat('all')}>Any</Chip>
            {BOOK_FORMATS.map((f) => (
              <Chip key={f} active={format === f} onClick={() => setFormat(f)}>{FORMAT_LABEL[f]}</Chip>
            ))}
          </div>
        </Section>
        <Section title="Other">
          <Chip active={favorites} onClick={() => setFavorites(!favorites)}>
            <Heart size={15} fill={favorites ? 'currentColor' : 'none'} /> Favorites only
          </Chip>
        </Section>
      </Sheet>
    </Page>
  )
}
