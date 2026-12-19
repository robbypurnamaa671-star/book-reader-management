import { Camera, ChevronDown, Heart, ImageMinus, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { BookCover, StarInput } from '../../components/books'
import { Button, Chip, confirmDialog, FieldError, IconButton, Input, Label, Select, TextArea, Toggle } from '../../components/ui'
import { useBackHandler } from '../../services/back'
import { useCoverURL } from '../../services/covers'
import { addCategory, bookById, saveBook, setInCollection, useData, validateBook, type BookInput } from '../../services/store'
import { toast } from '../../services/toast'
import { BOOK_FORMATS, READING_STATUSES, type Book, type BookFormat, type ReadingStatus } from '../../types/models'
import { DEFAULT_CATEGORIES, FORMAT_LABEL, STATUS_LABEL } from '../../utils/labels'
import { prepareCover } from '../../utils/image'
import { cx } from '../../utils/util'

const intOrNull = (s: string) => (s.trim() === '' ? null : Number(s))
const NEW_CAT = '__new__'

export default function BookForm() {
  const { id } = useParams()
  const editing = bookById(id)
  const data = useData()
  const nav = useNavigate()
  const fileRef = useRef<HTMLInputElement>(null)
  const init = useRef(editing)
  const b0 = init.current
  const [title, setTitle] = useState(b0?.title ?? '')
  const [author, setAuthor] = useState(b0?.author ?? '')
  const [format, setFormat] = useState<BookFormat>(b0?.format ?? 'physical')
  const [status, setStatus] = useState<ReadingStatus>(b0?.status ?? 'want')
  const [pages, setPages] = useState(b0?.pages ? String(b0.pages) : '')
  const [currentPage, setCurrentPage] = useState(b0?.currentPage ? String(b0.currentPage) : '')
  const [hours, setHours] = useState(b0?.durationMin ? String(Math.floor(b0.durationMin / 60)) : '')
  const [mins, setMins] = useState(b0?.durationMin ? String(b0.durationMin % 60) : '')
  const [currentMin, setCurrentMin] = useState(b0?.currentMin ? String(b0.currentMin) : '')
  const [byTime, setByTime] = useState(b0 ? b0.progressMode === 'time' : true)
  const [category, setCategory] = useState(b0?.category ?? '')
  const [newCat, setNewCat] = useState('')
  const [publisher, setPublisher] = useState(b0?.publisher ?? '')
  const [year, setYear] = useState(b0?.year ? String(b0.year) : '')
  const [isbn, setIsbn] = useState(b0?.isbn ?? '')
  const [rating, setRating] = useState(b0?.rating ?? 0)
  const [description, setDescription] = useState(b0?.description ?? '')
  const [notes, setNotes] = useState(b0?.notes ?? '')
  const [favorite, setFavorite] = useState(b0?.favorite ?? false)
  const [cols, setCols] = useState<string[]>(() => (b0 ? data.collections.filter((c) => c.bookIds.includes(b0.id)).map((c) => c.id) : []))
  const [cover, setCover] = useState<Blob | null | undefined>(undefined)
  const [preview, setPreview] = useState('')
  const [more, setMore] = useState(!!b0 && !!(b0.publisher || b0.year || b0.isbn || b0.description || b0.notes))
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const existingCover = useCoverURL(b0?.coverId ?? '')
  const dirty = useRef(false)
  const touch = () => (dirty.current = true)

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview)
  }, [preview])

  const categories = useMemo(() => {
    const all = [...DEFAULT_CATEGORIES, ...data.categories.map((c) => c.name), ...data.books.map((b) => b.category)].filter(Boolean)
    if (category && category !== NEW_CAT) all.push(category)
    return [...new Set(all)].sort((a, b) => a.localeCompare(b))
  }, [data.categories, data.books, category])

  const leave = async () => {
    if (dirty.current && !(await confirmDialog({ title: 'Discard changes?', text: 'What you entered will not be saved.', confirm: 'Discard', danger: true }))) return
    dirty.current = false
    nav(-1)
  }
  useBackHandler(true, leave)

  if (id && !editing) {
    return (
      <div className="p-8 text-center">
        <p className="text-muted">This book no longer exists.</p>
        <Button className="mt-4" onClick={() => nav('/library', { replace: true })}>Go to library</Button>
      </div>
    )
  }

  const pickCover = async (f: File | undefined) => {
    if (!f) return
    try {
      const blob = await prepareCover(f)
      if (preview) URL.revokeObjectURL(preview)
      setPreview(URL.createObjectURL(blob))
      setCover(blob)
      touch()
    } catch (e) {
      toast((e as Error).message || 'This image could not be used.', 'error')
    }
  }

  const durationMin = hours.trim() || mins.trim() ? (Number(hours || 0) * 60 + Number(mins || 0)) || null : null
  const audiobookTimed = format === 'audiobook' && byTime

  const save = async () => {
    let cat = category === NEW_CAT ? newCat.trim() : category
    if (category === NEW_CAT && cat) await addCategory(cat)
    if (category === NEW_CAT && !cat) cat = ''
    const p = intOrNull(pages)
    const input: BookInput = {
      id: b0?.id,
      title: title.trim(), author: author.trim(), category: cat, pages: p, publisher: publisher.trim(), year: intOrNull(year), isbn: isbn.trim(), format, status,
      rating, description, notes, favorite,
      currentPage: status === 'completed' && p ? p : status === 'want' ? 0 : Number(currentPage || 0),
      durationMin: format === 'audiobook' ? durationMin : b0?.durationMin ?? null,
      currentMin: status === 'completed' && durationMin ? durationMin : status === 'want' ? 0 : Number(currentMin || 0),
      progressMode: audiobookTimed ? 'time' : 'pages',
    }
    if ([input.pages, input.year].some((n) => n !== null && !Number.isFinite(n))) return setErr('Numbers only, please.')
    const e = validateBook(input)
    if (e) {
      setErr(e)
      return
    }
    setBusy(true)
    const rec = await saveBook(input, cover)
    if (rec) {
      for (const c of data.collections) await setInCollection(c.id, rec.id, cols.includes(c.id))
    }
    setBusy(false)
    if (!rec) return toast('Could not save the book.', 'error')
    dirty.current = false
    toast(b0 ? 'Book updated' : 'Added to your bookshelf')
    if (b0) nav(-1)
    else nav(`/book/${rec.id}`, { replace: true })
  }

  const shownCover = cover === null ? '' : preview || existingCover
  const fakeBook: Pick<Book, 'title' | 'author' | 'coverId'> = { title: title || 'Untitled', author, coverId: '' }

  return (
    <div className="flex min-h-full flex-col">
      <header className="pt-safe sticky top-0 z-20 border-b border-line/60 bg-bg/95 backdrop-blur">
        <div className="mx-auto flex min-h-14 max-w-3xl items-center gap-1 px-2">
          <IconButton label="Cancel" onClick={leave}>
            <X size={22} />
          </IconButton>
          <h1 className="flex-1 truncate text-[1.0625rem] font-semibold">{b0 ? 'Edit book' : 'Add a book'}</h1>
          <Button variant="primary" size="sm" onClick={save} disabled={busy || !title.trim()}>
            Save
          </Button>
        </div>
      </header>
      <main className="anim-page mx-auto w-full max-w-3xl flex-1 px-4 pb-24 pt-4" onInput={touch}>
        <div className="mb-5 flex items-end gap-4">
          <div className="w-28 shrink-0">
            {shownCover ? (
              <div className="cover-shadow aspect-[2/3] overflow-hidden rounded-xl">
                <img src={shownCover} alt="Selected cover" className="h-full w-full object-cover" />
              </div>
            ) : (
              <BookCover book={fakeBook} size="lg" />
            )}
          </div>
          <div className="flex flex-col gap-2">
            <Button size="sm" icon={<Camera size={16} />} onClick={() => fileRef.current?.click()}>
              {shownCover ? 'Change cover' : 'Add cover'}
            </Button>
            {shownCover && (
              <Button size="sm" variant="ghost" icon={<ImageMinus size={16} />} onClick={() => (setCover(null), setPreview(''), touch())}>
                Remove cover
              </Button>
            )}
            <p className="text-xs text-muted">From your gallery or files. Stored on this device only.</p>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => (pickCover(e.target.files?.[0]), (e.target.value = ''))} />
          </div>
        </div>

        <Label label="Title *">
          <Input value={title} onChange={(e) => (setTitle(e.target.value), setErr(''))} placeholder="e.g. Atomic Habits" maxLength={200} autoFocus={!b0} enterKeyHint="next" />
        </Label>
        <Label label="Author">
          <Input value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="e.g. James Clear" maxLength={120} list="authors" />
          <datalist id="authors">
            {[...new Set(data.books.map((b) => b.author).filter(Boolean))].map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>
        </Label>
        <Label label="Format" group>
          <div className="flex flex-wrap gap-2">
            {BOOK_FORMATS.map((f) => (
              <Chip key={f} active={format === f} onClick={() => (setFormat(f), touch())}>
                {FORMAT_LABEL[f]}
              </Chip>
            ))}
          </div>
        </Label>
        <Label label="Reading status" group>
          <div className="flex flex-wrap gap-2">
            {READING_STATUSES.map((s) => (
              <Chip key={s} active={status === s} onClick={() => (setStatus(s), touch())}>
                {STATUS_LABEL[s]}
              </Chip>
            ))}
          </div>
        </Label>

        {format === 'audiobook' && (
          <div className="mb-4 rounded-2xl border border-line bg-surface p-3">
            <Toggle checked={byTime} onChange={(v) => (setByTime(v), touch())} label="Track progress by listening time" hint="Off: track by pages, or by status only." />
            {byTime && (
              <div className="mt-2 grid grid-cols-3 gap-2">
                <Label label="Hours">
                  <Input inputMode="numeric" value={hours} onChange={(e) => setHours(e.target.value.replace(/\D/g, '').slice(0, 3))} placeholder="0" />
                </Label>
                <Label label="Minutes">
                  <Input inputMode="numeric" value={mins} onChange={(e) => setMins(e.target.value.replace(/\D/g, '').slice(0, 2))} placeholder="0" />
                </Label>
                {(status === 'reading' || status === 'onhold' || status === 'abandoned') && (
                  <Label label="Listened (min)">
                    <Input inputMode="numeric" value={currentMin} onChange={(e) => setCurrentMin(e.target.value.replace(/\D/g, '').slice(0, 5))} placeholder="0" />
                  </Label>
                )}
              </div>
            )}
          </div>
        )}

        {!audiobookTimed && (
          <div className="grid grid-cols-2 gap-3">
            <Label label="Total pages" hint={pages ? undefined : 'Optional. Needed for page progress.'}>
              <Input inputMode="numeric" value={pages} onChange={(e) => (setPages(e.target.value.replace(/\D/g, '').slice(0, 6)), setErr(''))} placeholder="e.g. 320" />
            </Label>
            {(status === 'reading' || status === 'onhold' || status === 'abandoned') && (
              <Label label="Current page">
                <Input inputMode="numeric" value={currentPage} onChange={(e) => (setCurrentPage(e.target.value.replace(/\D/g, '').slice(0, 6)), setErr(''))} placeholder="0" />
              </Label>
            )}
          </div>
        )}

        <Label label="Category">
          <Select
            value={category}
            onChange={(v) => (setCategory(v), touch())}
            options={[{ value: '', label: 'No category' }, ...categories.map((c) => ({ value: c, label: c })), { value: NEW_CAT, label: '+ New category…' }]}
          />
        </Label>
        {category === NEW_CAT && (
          <Label label="New category name">
            <Input value={newCat} onChange={(e) => setNewCat(e.target.value)} maxLength={40} placeholder="e.g. Poetry from school" autoFocus />
          </Label>
        )}

        {data.collections.length > 0 && (
          <Label label="Collections" group hint="A book can be in several collections; it is never duplicated.">
            <div className="flex flex-wrap gap-2">
              {data.collections.map((c) => (
                <Chip key={c.id} active={cols.includes(c.id)} onClick={() => (setCols((x) => (x.includes(c.id) ? x.filter((y) => y !== c.id) : [...x, c.id])), touch())}>
                  {c.name}
                </Chip>
              ))}
            </div>
          </Label>
        )}

        <div className="mb-4 flex items-center justify-between">
          <span className="text-sm font-medium">Favorite</span>
          <button
            type="button"
            aria-pressed={favorite}
            onClick={() => (setFavorite(!favorite), touch())}
            className={cx('flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm', favorite ? 'bg-gold-soft text-gold-ink' : 'text-muted')}
          >
            <Heart size={18} fill={favorite ? 'currentColor' : 'none'} /> {favorite ? 'In favorites' : 'Add to favorites'}
          </button>
        </div>

        <Label label="Personal rating" group>
          <StarInput value={rating} onChange={(v) => (setRating(v), touch())} />
        </Label>

        <button type="button" onClick={() => setMore(!more)} aria-expanded={more} className="mb-3 flex min-h-12 w-full items-center justify-between rounded-2xl border border-line bg-surface px-4 text-sm font-medium">
          More details (publisher, year, ISBN, summary, notes)
          <ChevronDown size={18} className={cx('transition', more && 'rotate-180')} />
        </button>
        {more && (
          <div className="anim-pop">
            <Label label="Publisher">
              <Input value={publisher} onChange={(e) => setPublisher(e.target.value)} maxLength={120} />
            </Label>
            <div className="grid grid-cols-2 gap-3">
              <Label label="Publication year">
                <Input inputMode="numeric" value={year} onChange={(e) => (setYear(e.target.value.replace(/\D/g, '').slice(0, 4)), setErr(''))} placeholder="e.g. 2018" />
              </Label>
              <Label label="ISBN (optional)">
                <Input inputMode="numeric" value={isbn} onChange={(e) => setIsbn(e.target.value.replace(/[^0-9Xx-]/g, '').slice(0, 20))} placeholder="978…" />
              </Label>
            </div>
            <Label label="Description or summary">
              <TextArea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={5000} />
            </Label>
            <Label label="Personal notes" hint="For detailed notes and quotes, use Notes on the book's page.">
              <TextArea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={10000} />
            </Label>
          </div>
        )}
        <FieldError msg={err} />
        <Button variant="primary" size="lg" className="mt-4 w-full" onClick={save} disabled={busy || !title.trim()}>
          {b0 ? 'Save changes' : 'Add to bookshelf'}
        </Button>
      </main>
    </div>
  )
}
