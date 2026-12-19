import { BookmarkCheck, BookOpen, CheckCircle2, Heart, Layers, Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { BookCover } from '../../components/books'
import { Button, Card, FieldError, IconButton, Input, Label, Page, Section, Sheet, TextArea } from '../../components/ui'
import { collectionNameTaken, saveCollection, useData } from '../../services/store'
import { toast } from '../../services/toast'
import type { AppData, Book } from '../../types/models'

/** Automatic collections, derived from status and favorites. */
export const SMART = [
  { id: 'smart-want', name: 'Want to Read', icon: BookmarkCheck, test: (b: Book) => b.status === 'want' },
  { id: 'smart-reading', name: 'Currently Reading', icon: BookOpen, test: (b: Book) => b.status === 'reading' },
  { id: 'smart-completed', name: 'Completed', icon: CheckCircle2, test: (b: Book) => b.status === 'completed' },
  { id: 'smart-favorites', name: 'Favorites', icon: Heart, test: (b: Book) => b.favorite },
] as const

export function collectionBooks(d: AppData, id: string): Book[] {
  const smart = SMART.find((s) => s.id === id)
  if (smart) return d.books.filter(smart.test)
  const c = d.collections.find((x) => x.id === id)
  if (!c) return []
  const byId = new Map(d.books.map((b) => [b.id, b]))
  return c.bookIds.map((i) => byId.get(i)).filter((b): b is Book => !!b)
}

function Stack({ books }: { books: Book[] }) {
  if (!books.length)
    return (
      <div className="flex h-[4.5rem] w-14 items-center justify-center rounded-lg border border-dashed border-line text-muted">
        <Layers size={18} />
      </div>
    )
  return (
    <div className="relative h-[4.5rem] w-[4.75rem] shrink-0">
      {books.slice(0, 3).map((b, i) => (
        <div key={b.id} className="absolute top-0" style={{ left: i * 10, zIndex: 3 - i, transform: `scale(${1 - i * 0.08})`, transformOrigin: 'left center' }}>
          <BookCover book={b} size="xs" className="!w-12" />
        </div>
      ))}
    </div>
  )
}

export default function CollectionsScreen() {
  const data = useData()
  const nav = useNavigate()
  const [create, setCreate] = useState(false)
  return (
    <Page title="Collections" back actions={<IconButton label="New collection" onClick={() => setCreate(true)}><Plus size={22} /></IconButton>}>
      <Section title="Automatic">
        <div className="grid grid-cols-2 gap-2">
          {SMART.map((s) => {
            const n = data.books.filter(s.test).length
            return (
              <Card key={s.id} onClick={() => nav(`/collections/${s.id}`)} className="!p-3.5">
                <s.icon size={20} className="text-accent-strong" />
                <div className="mt-2 font-semibold">{s.name}</div>
                <div className="text-xs text-muted">{n} book{n === 1 ? '' : 's'}</div>
              </Card>
            )
          })}
        </div>
      </Section>
      <Section title="My collections" action={<button type="button" className="min-h-9 text-sm font-medium text-accent-strong" onClick={() => setCreate(true)}>New</button>}>
        <div className="flex flex-col gap-2">
          {data.collections
            .slice()
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((c) => {
              const books = collectionBooks(data, c.id)
              return (
                <Card key={c.id} onClick={() => nav(`/collections/${c.id}`)} className="flex items-center gap-3 !p-3">
                  <Stack books={books} />
                  <div className="min-w-0 flex-1">
                    <div className="serif truncate text-[1.05rem] font-semibold">{c.name}</div>
                    <div className="text-xs text-muted">
                      {books.length} book{books.length === 1 ? '' : 's'}
                      {books.length ? ` · ${books.filter((b) => b.status === 'completed').length} completed` : ''}
                    </div>
                  </div>
                </Card>
              )
            })}
          {data.collections.length === 0 && <p className="rounded-2xl border border-dashed border-line p-5 text-center text-sm text-muted">Create lists like "Summer reads" or "Recommended by Dad".</p>}
        </div>
      </Section>
      <CollectionSheet open={create} onClose={() => setCreate(false)} onSaved={(id) => nav(`/collections/${id}`)} />
    </Page>
  )
}

export function CollectionSheet({ open, onClose, initial, onSaved }: { open: boolean; onClose: () => void; initial?: { id: string; name: string; description: string }; onSaved?: (id: string) => void }) {
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [err, setErr] = useState('')
  const [was, setWas] = useState(false)
  if (open !== was) {
    setWas(open)
    if (open) {
      setName(initial?.name ?? '')
      setDesc(initial?.description ?? '')
      setErr('')
    }
  }
  const save = async () => {
    if (!name.trim()) return setErr('Give the collection a name.')
    if (collectionNameTaken(name, initial?.id)) return setErr('You already have a collection with this name.')
    const rec = await saveCollection({ id: initial?.id, name, description: desc })
    if (!rec) return
    toast(initial ? 'Collection renamed' : 'Collection created')
    onClose()
    if (!initial) onSaved?.(rec.id)
  }
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'Rename collection' : 'New collection'} footer={<Button variant="primary" className="flex-1" onClick={save}>Save</Button>}>
      <Label label="Name">
        <Input value={name} onChange={(e) => (setName(e.target.value), setErr(''))} maxLength={50} autoFocus placeholder="e.g. Summer reads" />
      </Label>
      <Label label="Description (optional)">
        <TextArea rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={300} />
      </Label>
      <FieldError msg={err} />
    </Sheet>
  )
}
