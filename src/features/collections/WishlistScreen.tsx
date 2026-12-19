import { BookPlus, Check, Lightbulb, MoreVertical, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { ActionSheet, Badge, Button, Card, Chip, Empty, FieldError, IconButton, Input, Label, Page, Sheet, TextArea } from '../../components/ui'
import { bookById, deleteRecommendation, moveToLibrary, restoreRecommendation, saveRecommendation, useData } from '../../services/store'
import { toast } from '../../services/toast'
import { PRIORITIES, type Priority, type Recommendation } from '../../types/models'
import { PRIORITY_LABEL } from '../../utils/labels'

const ORDER: Record<Priority, number> = { high: 0, medium: 1, low: 2 }

export default function WishlistScreen() {
  const data = useData()
  const nav = useNavigate()
  const [edit, setEdit] = useState<Partial<Recommendation> | null>(null)
  const [menu, setMenu] = useState<Recommendation | null>(null)
  const [show, setShow] = useState<'open' | 'added'>('open')
  const list = data.wishlist
    .filter((w) => (show === 'open' ? !w.bookId : !!w.bookId))
    .sort((a, b) => ORDER[a.priority] - ORDER[b.priority] || b.createdAt.localeCompare(a.createdAt))
  const add = async (w: Recommendation) => {
    const b = await moveToLibrary(w.id)
    if (b) toast('Added to your library as Want to Read', 'ok', { label: 'Open', run: () => nav(`/book/${b.id}`) })
  }
  return (
    <Page title="Books to Discover" subtitle="Your personal wishlist" back actions={<IconButton label="Save a book" onClick={() => setEdit({})}><Plus size={22} /></IconButton>}>
      {data.wishlist.length === 0 ? (
        <Empty
          icon={<Lightbulb size={32} className="text-gold" />}
          title="Nothing saved yet"
          text="Heard about a good book from a friend, a podcast or a shop? Save it here so you don't forget why."
          action={<Button variant="primary" onClick={() => setEdit({})}>Save a book</Button>}
        />
      ) : (
        <>
          <div className="mb-4 flex gap-2">
            <Chip active={show === 'open'} onClick={() => setShow('open')}>To consider · {data.wishlist.filter((w) => !w.bookId).length}</Chip>
            <Chip active={show === 'added'} onClick={() => setShow('added')}>Added to library · {data.wishlist.filter((w) => w.bookId).length}</Chip>
          </div>
          {list.length === 0 && <p className="py-8 text-center text-sm text-muted">Nothing here.</p>}
          <div className="flex flex-col gap-2">
            {list.map((w) => (
              <Card key={w.id} className="!p-3.5">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Badge tone={w.priority === 'high' ? 'gold' : 'muted'}>{PRIORITY_LABEL[w.priority]}</Badge>
                    </div>
                    <div className="serif mt-1.5 text-[1.05rem] font-semibold leading-snug">{w.title}</div>
                    {w.author && <div className="text-sm text-muted">{w.author}</div>}
                    {w.source && <div className="mt-1.5 text-xs text-muted">From: {w.source}</div>}
                    {w.reason && <p className="mt-1 text-sm italic">{w.reason}</p>}
                  </div>
                  <IconButton label="Options" onClick={() => setMenu(w)} className="-mr-2 -mt-1">
                    <MoreVertical size={20} />
                  </IconButton>
                </div>
                {w.bookId ? (
                  <Button size="sm" variant="ghost" className="mt-2" icon={<Check size={16} />} onClick={() => bookById(w.bookId) && nav(`/book/${w.bookId}`)}>
                    In your library
                  </Button>
                ) : (
                  <Button size="sm" variant="secondary" className="mt-3" icon={<BookPlus size={16} />} onClick={() => add(w)}>
                    Add to library
                  </Button>
                )}
              </Card>
            ))}
          </div>
        </>
      )}
      <WishSheet value={edit} onClose={() => setEdit(null)} />
      <ActionSheet
        open={!!menu}
        onClose={() => setMenu(null)}
        title={menu?.title}
        actions={
          menu
            ? [
                { label: 'Edit', icon: <Pencil size={18} />, onClick: () => setEdit(menu) },
                {
                  label: 'Delete', icon: <Trash2 size={18} />, danger: true,
                  onClick: async () => {
                    await deleteRecommendation(menu.id)
                    toast('Removed', 'ok', { label: 'Undo', run: () => restoreRecommendation(menu) })
                  },
                },
              ]
            : []
        }
      />
    </Page>
  )
}

function WishSheet({ value, onClose }: { value: Partial<Recommendation> | null; onClose: () => void }) {
  const [v, setV] = useState<Partial<Recommendation>>({})
  const [key, setKey] = useState<Partial<Recommendation> | null>(null)
  const [err, setErr] = useState('')
  if (value && key !== value) {
    setKey(value)
    setV({ priority: 'medium', ...value })
    setErr('')
  }
  const set = (p: Partial<Recommendation>) => (setV({ ...v, ...p }), setErr(''))
  const save = async () => {
    if (!v.title?.trim()) return setErr('Add the book title.')
    const ok = await saveRecommendation({ id: v.id, title: v.title, author: v.author ?? '', source: v.source ?? '', reason: v.reason ?? '', priority: v.priority ?? 'medium' })
    if (ok) {
      toast(v.id ? 'Saved' : 'Saved to your wishlist')
      onClose()
    }
  }
  return (
    <Sheet open={!!value} onClose={onClose} title={v.id ? 'Edit' : 'Save a book for later'} footer={<Button variant="primary" className="flex-1" onClick={save}>Save</Button>}>
      <Label label="Title *">
        <Input value={v.title ?? ''} onChange={(e) => set({ title: e.target.value })} maxLength={200} autoFocus={!v.id} />
      </Label>
      <Label label="Author">
        <Input value={v.author ?? ''} onChange={(e) => set({ author: e.target.value })} maxLength={120} />
      </Label>
      <Label label="Recommended by / where I heard of it">
        <Input value={v.source ?? ''} onChange={(e) => set({ source: e.target.value })} maxLength={120} placeholder="e.g. Sarah, a podcast, the bookshop" />
      </Label>
      <Label label="Why I want to read it">
        <TextArea rows={2} value={v.reason ?? ''} onChange={(e) => set({ reason: e.target.value })} maxLength={1000} />
      </Label>
      <Label label="Priority" group>
        <div className="flex gap-2">
          {PRIORITIES.map((p) => (
            <Chip key={p} active={v.priority === p} onClick={() => set({ priority: p })}>
              {PRIORITY_LABEL[p]}
            </Chip>
          ))}
        </div>
      </Label>
      <FieldError msg={err} />
    </Sheet>
  )
}
