import { Heart, NotebookPen, Quote, Trash2, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { BookCover, BookPicker } from '../../components/books'
import { Button, confirmDialog, FieldError, IconButton, Input, Label, Segmented, TextArea } from '../../components/ui'
import { useBackHandler } from '../../services/back'
import { bookById, deleteNote, restoreNote, saveNote, useData, validateNote, type NoteInput } from '../../services/store'
import { toast } from '../../services/toast'
import type { NoteType } from '../../types/models'
import { cx } from '../../utils/util'

export default function NoteEditor() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const data = useData()
  const nav = useNavigate()
  const existing = id ? data.notes.find((n) => n.id === id) : undefined
  const init = useRef(existing)
  const n0 = init.current
  const presetBook = bookById(params.get('book') ?? '')
  const [bookId, setBookId] = useState(n0?.bookId ?? presetBook?.id ?? '')
  const [type, setType] = useState<NoteType>(n0?.type ?? (params.get('type') === 'quote' ? 'quote' : 'note'))
  const [title, setTitle] = useState(n0?.title ?? '')
  const [content, setContent] = useState(n0?.content ?? '')
  const [page, setPage] = useState(n0?.page !== undefined && n0?.page !== null ? String(n0.page) : presetBook && !n0 && presetBook.status === 'reading' && presetBook.currentPage ? String(presetBook.currentPage) : '')
  const [tags, setTags] = useState(n0?.tags.join(', ') ?? '')
  const [favorite, setFavorite] = useState(n0?.favorite ?? false)
  const [picker, setPicker] = useState(false)
  const [err, setErr] = useState('')
  const dirty = useRef(false)
  const book = bookById(bookId)

  const leave = async () => {
    if (dirty.current && !(await confirmDialog({ title: 'Discard this note?', text: 'What you wrote will not be saved.', confirm: 'Discard', danger: true }))) return
    dirty.current = false
    nav(-1)
  }
  useBackHandler(!picker, leave)

  if (id && !existing && !n0) {
    return (
      <div className="p-8 text-center">
        <p className="text-muted">This note no longer exists.</p>
        <Button className="mt-4" onClick={() => nav('/notes', { replace: true })}>All notes</Button>
      </div>
    )
  }

  const save = async () => {
    const input: NoteInput = {
      id: n0?.id, bookId, type, title, content, favorite,
      page: page.trim() ? Number(page) : null,
      tags: tags.split(/[,\n]/).map((t) => t.trim()).filter(Boolean),
    }
    const e = validateNote(input)
    if (e) return setErr(e)
    const rec = await saveNote(input)
    if (!rec) return setErr('Could not save the note.')
    dirty.current = false
    toast(n0 ? 'Note updated' : 'Note saved')
    nav(-1)
  }
  const remove = async () => {
    if (!n0) return
    await deleteNote(n0.id)
    dirty.current = false
    toast('Note deleted', 'ok', { label: 'Undo', run: () => restoreNote(n0) })
    nav(-1)
  }

  return (
    <div className="flex min-h-full flex-col">
      <header className="pt-safe sticky top-0 z-20 border-b border-line/60 bg-bg/95 backdrop-blur">
        <div className="mx-auto flex min-h-14 max-w-3xl items-center gap-1 px-2">
          <IconButton label="Cancel" onClick={leave}>
            <X size={22} />
          </IconButton>
          <h1 className="flex-1 truncate text-[1.0625rem] font-semibold">{n0 ? 'Edit note' : type === 'quote' ? 'New quote' : 'New note'}</h1>
          {n0 && (
            <IconButton label="Delete note" onClick={remove}>
              <Trash2 size={20} />
            </IconButton>
          )}
          <Button variant="primary" size="sm" onClick={save}>
            Save
          </Button>
        </div>
      </header>
      <main className="anim-page mx-auto w-full max-w-3xl flex-1 px-4 pb-24 pt-4" onInput={() => (dirty.current = true)}>
        <Label label="Book" group>
          <button type="button" onClick={() => setPicker(true)} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-line bg-surface px-3 text-left">
            {book ? (
              <>
                <BookCover book={book} size="xs" />
                <span className="serif min-w-0 flex-1 truncate font-semibold">{book.title}</span>
                <span className="text-xs text-accent-strong">Change</span>
              </>
            ) : (
              <span className="text-muted">{data.books.length ? 'Choose a book…' : 'Add a book to your library first'}</span>
            )}
          </button>
        </Label>
        <Segmented
          value={type}
          onChange={(v) => ((dirty.current = true), setType(v))}
          options={[
            { value: 'note', label: <span className="flex items-center justify-center gap-1.5"><NotebookPen size={15} /> General note</span> },
            { value: 'quote', label: <span className="flex items-center justify-center gap-1.5"><Quote size={15} /> Quote / highlight</span> },
          ]}
          className="mb-4"
        />
        <Label label="Title (optional)">
          <Input value={title} onChange={(e) => (setTitle(e.target.value), setErr(''))} maxLength={120} placeholder={type === 'quote' ? 'e.g. On habits' : 'e.g. Small improvements'} />
        </Label>
        <Label label={type === 'quote' ? 'Quote' : 'Note'}>
          <TextArea
            rows={8}
            value={content}
            onChange={(e) => (setContent(e.target.value), setErr(''))}
            maxLength={10000}
            className={cx('serif text-[1.05rem]', type === 'quote' && 'italic')}
            placeholder={type === 'quote' ? 'Copy the passage exactly as written…' : 'An idea, a lesson, a question…'}
          />
        </Label>
        <div className="grid grid-cols-[7rem_1fr] gap-3">
          <Label label="Page">
            <Input inputMode="numeric" value={page} onChange={(e) => (setPage(e.target.value.replace(/\D/g, '').slice(0, 6)), setErr(''))} placeholder="—" />
          </Label>
          <Label label="Tags" hint="Separate with commas">
            <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="habits, systems" />
          </Label>
        </div>
        <button
          type="button"
          aria-pressed={favorite}
          onClick={() => ((dirty.current = true), setFavorite(!favorite))}
          className={cx('flex min-h-12 items-center gap-2 rounded-xl px-3 text-sm', favorite ? 'bg-gold-soft text-gold-ink' : 'text-muted')}
        >
          <Heart size={18} fill={favorite ? 'currentColor' : 'none'} /> {favorite ? 'Important (favorite)' : 'Mark as important'}
        </button>
        <FieldError msg={err} />
      </main>
      <BookPicker open={picker} onClose={() => setPicker(false)} books={data.books} onPick={(b) => ((dirty.current = true), setBookId(b.id), setErr(''))} />
    </div>
  )
}
