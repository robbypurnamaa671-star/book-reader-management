import { Check, MinusCircle, MoreVertical, Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { BookCover, BookRow } from '../../components/books'
import { ActionSheet, Button, Empty, IconButton, Input, Page, Sheet } from '../../components/ui'
import { addBooksToCollection, deleteCollection, restoreCollection, setInCollection, useData } from '../../services/store'
import { toast } from '../../services/toast'
import { cx } from '../../utils/util'
import { collectionBooks, CollectionSheet, SMART } from './CollectionsScreen'

export default function CollectionScreen() {
  const { id = '' } = useParams()
  const data = useData()
  const nav = useNavigate()
  const smart = SMART.find((s) => s.id === id)
  const col = data.collections.find((c) => c.id === id)
  const books = useMemo(() => collectionBooks(data, id), [data, id])
  const [menu, setMenu] = useState(false)
  const [rename, setRename] = useState(false)
  const [adding, setAdding] = useState(false)
  const [editMode, setEditMode] = useState(false)
  if (!smart && !col) {
    return (
      <Page title="Collection" back>
        <Empty title="This collection no longer exists." action={<Button onClick={() => nav('/collections', { replace: true })}>All collections</Button>} />
      </Page>
    )
  }
  const name = smart?.name ?? col!.name
  const completed = books.filter((b) => b.status === 'completed').length
  const pages = books.reduce((s, b) => s + (b.pages ?? 0), 0)
  const rated = books.filter((b) => b.rating)
  const avg = rated.length ? rated.reduce((s, b) => s + b.rating, 0) / rated.length : 0
  const remove = async () => {
    if (!col) return
    await deleteCollection(col.id)
    toast('Collection deleted. Its books stay in your library.', 'ok', { label: 'Undo', run: () => restoreCollection(col) })
    nav('/collections', { replace: true })
  }

  return (
    <Page
      title={name}
      subtitle={smart ? 'Automatic collection' : col!.description || undefined}
      back
      actions={
        col && (
          <IconButton label="Collection options" onClick={() => setMenu(true)}>
            <MoreVertical size={22} />
          </IconButton>
        )
      }
    >
      <div className="mb-5 grid grid-cols-4 gap-2 text-center">
        {[
          ['Books', books.length],
          ['Completed', completed],
          ['Pages', pages.toLocaleString('en-GB')],
          ['Avg rating', avg ? avg.toFixed(1) : '—'],
        ].map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-surface-2 px-1 py-3">
            <div className="font-semibold tabular-nums">{v}</div>
            <div className="text-[0.6875rem] text-muted">{k}</div>
          </div>
        ))}
      </div>
      {col && (
        <div className="mb-3 flex gap-2">
          <Button variant="primary" size="sm" icon={<Plus size={16} />} onClick={() => setAdding(true)}>
            Add books
          </Button>
          {books.length > 0 && (
            <Button variant={editMode ? 'secondary' : 'ghost'} size="sm" onClick={() => setEditMode(!editMode)}>
              {editMode ? 'Done' : 'Remove books'}
            </Button>
          )}
        </div>
      )}
      {books.length === 0 ? (
        <Empty title="No books here yet" text={smart ? 'Books appear here automatically.' : 'Add books from your library. A book can belong to many collections.'} />
      ) : (
        <div className="-mx-2 flex flex-col">
          {books.map((b) => (
            <BookRow
              key={b.id}
              book={b}
              onClick={() => (editMode ? undefined : nav(`/book/${b.id}`))}
              right={
                editMode && col ? (
                  <IconButton label={`Remove ${b.title} from ${name}`} className="text-danger" onClick={() => setInCollection(col.id, b.id, false)}>
                    <MinusCircle size={22} />
                  </IconButton>
                ) : undefined
              }
            />
          ))}
        </div>
      )}
      {col && (
        <>
          <ActionSheet
            open={menu}
            onClose={() => setMenu(false)}
            title={name}
            actions={[
              { label: 'Rename', icon: <Pencil size={18} />, onClick: () => setRename(true) },
              { label: 'Delete collection', icon: <Trash2 size={18} />, danger: true, onClick: remove },
            ]}
          />
          <CollectionSheet open={rename} onClose={() => setRename(false)} initial={col} />
          <AddBooksSheet open={adding} onClose={() => setAdding(false)} collectionId={col.id} existing={col.bookIds} />
        </>
      )}
    </Page>
  )
}

function AddBooksSheet({ open, onClose, collectionId, existing }: { open: boolean; onClose: () => void; collectionId: string; existing: string[] }) {
  const data = useData()
  const [sel, setSel] = useState<string[]>([])
  const [q, setQ] = useState('')
  const avail = data.books.filter((b) => !existing.includes(b.id) && (!q.trim() || (b.title + ' ' + b.author).toLowerCase().includes(q.trim().toLowerCase())))
  const close = () => (setSel([]), setQ(''), onClose())
  return (
    <Sheet
      open={open}
      onClose={close}
      title="Add books"
      footer={
        <Button variant="primary" className="flex-1" disabled={!sel.length} onClick={async () => (await addBooksToCollection(collectionId, sel), toast(`${sel.length} added`), close())}>
          Add {sel.length || ''} book{sel.length === 1 ? '' : 's'}
        </Button>
      }
    >
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search books" className="mb-2" />
      {avail.length === 0 && <p className="py-6 text-center text-sm text-muted">{data.books.length ? 'Every matching book is already here.' : 'Your library is empty.'}</p>}
      <div className="flex flex-col">
        {avail.map((b) => {
          const on = sel.includes(b.id)
          return (
            <button key={b.id} type="button" role="checkbox" aria-checked={on} onClick={() => setSel(on ? sel.filter((x) => x !== b.id) : [...sel, b.id])} className="flex items-center gap-3 rounded-xl p-2 text-left active:bg-surface-2">
              <BookCover book={b} size="xs" />
              <div className="min-w-0 flex-1">
                <div className="serif truncate font-semibold">{b.title}</div>
                <div className="truncate text-xs text-muted">{b.author}</div>
              </div>
              <span className={cx('flex h-6 w-6 items-center justify-center rounded-md border', on ? 'border-accent bg-accent text-accent-ink' : 'border-line')}>{on && <Check size={16} />}</span>
            </button>
          )
        })}
      </div>
    </Sheet>
  )
}
