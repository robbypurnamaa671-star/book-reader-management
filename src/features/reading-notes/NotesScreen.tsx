import { Heart, NotebookPen, Plus, Quote, Search, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { BookCover } from '../../components/books'
import { Button, Card, Chip, Empty, IconButton, Page } from '../../components/ui'
import { bookById, toggleNoteFavorite, useData } from '../../services/store'
import type { ReadingNote } from '../../types/models'
import { dayOf, fmtDate } from '../../utils/date'
import { cx } from '../../utils/util'

export function searchNotes(notes: ReadingNote[], q: string, titles: Map<string, string>): ReadingNote[] {
  const s = q.trim().toLowerCase()
  if (!s) return notes
  return notes.filter((n) => n.title.toLowerCase().includes(s) || n.content.toLowerCase().includes(s) || n.tags.some((t) => t.includes(s.replace(/^#/, ''))) || (titles.get(n.bookId) ?? '').toLowerCase().includes(s))
}

export default function NotesScreen() {
  const data = useData()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const bookFilter = params.get('book') ?? ''
  const filterBook = bookById(bookFilter)
  const [q, setQ] = useState('')
  const [type, setType] = useState<'all' | 'note' | 'quote' | 'fav'>('all')
  const [tag, setTag] = useState('')
  const titles = useMemo(() => new Map(data.books.map((b) => [b.id, b.title])), [data.books])
  const list = useMemo(() => {
    let l = data.notes.filter((n) => (!bookFilter || n.bookId === bookFilter) && (type === 'all' || (type === 'fav' ? n.favorite : n.type === type)) && (!tag || n.tags.includes(tag)))
    l = searchNotes(l, q, titles)
    return l.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }, [data.notes, bookFilter, type, tag, q, titles])
  const tags = useMemo(() => [...new Set(data.notes.flatMap((n) => n.tags))].sort(), [data.notes])
  // Group by book so notes stay organised per book.
  const groups = useMemo(() => {
    const m = new Map<string, ReadingNote[]>()
    for (const n of list) m.set(n.bookId, [...(m.get(n.bookId) ?? []), n])
    return [...m.entries()]
  }, [list])

  return (
    <Page title="Notes & Highlights" subtitle={`${data.notes.length} saved`} back actions={<IconButton label="New note" onClick={() => nav(`/notes/new${bookFilter ? `?book=${bookFilter}` : ''}`)}><Plus size={22} /></IconButton>}>
      {data.notes.length === 0 ? (
        <Empty
          icon={<NotebookPen size={32} />}
          title="No notes yet"
          text="Save lessons, ideas and memorable quotes from your books. They stay on this device."
          action={data.books.length ? <Button variant="primary" onClick={() => nav('/notes/new')}>Write a note</Button> : <Button onClick={() => nav('/book/new')}>Add a book first</Button>}
        />
      ) : (
        <>
          <div className="relative mb-3">
            <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes, quotes, tags" aria-label="Search notes" className="min-h-12 w-full rounded-2xl border border-line bg-surface pl-10 pr-3 text-base outline-none focus:border-accent" />
          </div>
          {filterBook && (
            <div className="mb-3 flex items-center gap-2 rounded-2xl bg-accent-soft px-3 py-2 text-sm">
              <span className="flex-1 truncate">
                Only <span className="serif font-semibold">{filterBook.title}</span>
              </span>
              <IconButton label="Show notes from all books" className="h-9 w-9" onClick={() => setParams({}, { replace: true })}>
                <X size={16} />
              </IconButton>
            </div>
          )}
          <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4">
            <Chip active={type === 'all'} onClick={() => setType('all')}>All</Chip>
            <Chip active={type === 'note'} onClick={() => setType('note')}><NotebookPen size={14} /> Notes</Chip>
            <Chip active={type === 'quote'} onClick={() => setType('quote')}><Quote size={14} /> Quotes</Chip>
            <Chip active={type === 'fav'} onClick={() => setType('fav')}><Heart size={14} /> Favorites</Chip>
            {tags.map((t) => (
              <Chip key={t} active={tag === t} onClick={() => setTag(tag === t ? '' : t)}>#{t}</Chip>
            ))}
          </div>
          {list.length === 0 && <Empty title="Nothing matches" text="Try another word or filter." />}
          {groups.map(([bookId, notes]) => {
            const b = bookById(bookId)
            return (
              <section key={bookId} className="mb-6">
                <button type="button" onClick={() => nav(`/book/${bookId}`)} className="mb-2 flex items-center gap-2.5 text-left">
                  {b && <BookCover book={b} size="xs" className="!w-7" />}
                  <span className="serif font-semibold">{b?.title}</span>
                  <span className="text-xs text-muted">{notes.length}</span>
                </button>
                <div className="flex flex-col gap-2">
                  {notes.map((n) => (
                    <NoteCard key={n.id} n={n} q={q} onOpen={() => nav(`/notes/${n.id}/edit`)} />
                  ))}
                </div>
              </section>
            )
          })}
        </>
      )}
    </Page>
  )
}

function Highlight({ text, q }: { text: string; q: string }) {
  const s = q.trim()
  if (!s) return <>{text}</>
  const i = text.toLowerCase().indexOf(s.toLowerCase())
  if (i < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + s.length)}</mark>
      {text.slice(i + s.length)}
    </>
  )
}

export function NoteCard({ n, q = '', onOpen }: { n: ReadingNote; q?: string; onOpen: () => void }) {
  return (
    <Card className="!p-0">
      <div className="flex">
        <button type="button" onClick={onOpen} className="min-w-0 flex-1 p-3.5 text-left">
          <div className="flex items-center gap-2 text-xs text-muted">
            {n.type === 'quote' ? <Quote size={13} className="text-gold" /> : <NotebookPen size={13} />}
            <span>{n.type === 'quote' ? 'Quote' : 'Note'}</span>
            {n.page !== null && <span>· p. {n.page}</span>}
            <span>· {fmtDate(dayOf(n.createdAt))}</span>
          </div>
          {n.title && <div className="mt-1 font-semibold"><Highlight text={n.title} q={q} /></div>}
          <p className={cx('mt-0.5 line-clamp-4 whitespace-pre-wrap text-sm', n.type === 'quote' && 'serif text-[0.95rem] italic')}>
            {n.type === 'quote' ? '“' : ''}
            <Highlight text={n.content} q={q} />
            {n.type === 'quote' ? '”' : ''}
          </p>
          {n.tags.length > 0 && <div className="mt-1.5 flex flex-wrap gap-1 text-xs text-accent-strong">{n.tags.map((t) => <span key={t}>#{t}</span>)}</div>}
        </button>
        <IconButton label={n.favorite ? 'Remove from favorites' : 'Mark as favorite'} onClick={() => toggleNoteFavorite(n.id)} className={n.favorite ? 'text-gold' : 'text-muted'}>
          <Heart size={18} fill={n.favorite ? 'currentColor' : 'none'} />
        </IconButton>
      </div>
    </Card>
  )
}
