import { Lock, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { BookCover, StarInput } from '../../components/books'
import { Button, Chip, confirmDialog, IconButton, Label, TextArea } from '../../components/ui'
import { useBackHandler } from '../../services/back'
import { bookById, deleteReview, saveReview, setRating, useData } from '../../services/store'
import { toast } from '../../services/toast'
import type { BookReview } from '../../types/models'

export default function ReviewScreen() {
  const { id } = useParams()
  const data = useData()
  const nav = useNavigate()
  const book = bookById(id)
  const existing = data.reviews.find((r) => r.bookId === id)
  const init = useRef(existing)
  const [rating, setR] = useState(book?.rating ?? 0)
  const [liked, setLiked] = useState(init.current?.liked ?? '')
  const [learned, setLearned] = useState(init.current?.learned ?? '')
  const [recommend, setRecommend] = useState<BookReview['recommend']>(init.current?.recommend ?? '')
  const [review, setReview] = useState(init.current?.review ?? '')
  const dirty = useRef(false)
  const leave = async () => {
    if (dirty.current && !(await confirmDialog({ title: 'Discard changes?', confirm: 'Discard', danger: true }))) return
    nav(-1)
  }
  useBackHandler(true, leave)
  if (!book) return null
  const save = async () => {
    await setRating(book.id, rating)
    if (liked.trim() || learned.trim() || review.trim() || recommend) await saveReview({ bookId: book.id, liked, learned, recommend, review })
    else if (existing) await deleteReview(book.id)
    dirty.current = false
    toast('Review saved')
    nav(-1)
  }
  return (
    <div className="flex min-h-full flex-col">
      <header className="pt-safe sticky top-0 z-20 border-b border-line/60 bg-bg/95 backdrop-blur">
        <div className="mx-auto flex min-h-14 max-w-3xl items-center gap-1 px-2">
          <IconButton label="Cancel" onClick={leave}>
            <X size={22} />
          </IconButton>
          <h1 className="flex-1 truncate text-[1.0625rem] font-semibold">Rating & review</h1>
          <Button variant="primary" size="sm" onClick={save}>
            Save
          </Button>
        </div>
      </header>
      <main className="anim-page mx-auto w-full max-w-3xl flex-1 px-4 pb-24 pt-4" onInput={() => (dirty.current = true)}>
        <div className="mb-5 flex items-center gap-4">
          <BookCover book={book} size="md" />
          <div className="min-w-0">
            <div className="serif line-clamp-2 text-lg font-semibold">{book.title}</div>
            {book.author && <div className="text-sm text-muted">{book.author}</div>}
          </div>
        </div>
        <Label label="Your rating" group>
          <StarInput value={rating} onChange={(v) => ((dirty.current = true), setR(v))} />
        </Label>
        <Label label="What I liked">
          <TextArea rows={3} value={liked} onChange={(e) => setLiked(e.target.value)} maxLength={5000} />
        </Label>
        <Label label="What I learned">
          <TextArea rows={3} value={learned} onChange={(e) => setLearned(e.target.value)} maxLength={5000} />
        </Label>
        <Label label="Would I recommend this book?" group>
          <div className="flex gap-2">
            {(['yes', 'maybe', 'no'] as const).map((v) => (
              <Chip key={v} active={recommend === v} onClick={() => ((dirty.current = true), setRecommend(recommend === v ? '' : v))}>
                {v === 'yes' ? 'Yes' : v === 'no' ? 'No' : 'Maybe'}
              </Chip>
            ))}
          </div>
        </Label>
        <Label label="Personal review">
          <TextArea rows={6} value={review} onChange={(e) => setReview(e.target.value)} maxLength={5000} className="serif" />
        </Label>
        <p className="flex items-center gap-2 text-xs text-muted">
          <Lock size={14} /> Reviews are private and stay on this device.
        </p>
      </main>
    </div>
  )
}
