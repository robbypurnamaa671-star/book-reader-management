import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button, Card, confirmDialog, FieldError, IconButton, Input, Label, Page, Section, Sheet } from '../../components/ui'
import { addCategory, deleteCategory, renameCategory, useData } from '../../services/store'
import { toast } from '../../services/toast'
import { DEFAULT_CATEGORIES } from '../../utils/labels'

export default function CategoriesScreen() {
  const data = useData()
  const [name, setName] = useState('')
  const [err, setErr] = useState('')
  const [edit, setEdit] = useState<{ id: string; name: string } | null>(null)
  const count = (n: string) => data.books.filter((b) => b.category === n).length
  const add = async () => {
    const n = name.trim()
    if (!n) return
    if ([...DEFAULT_CATEGORIES, ...data.categories.map((c) => c.name)].some((c) => c.toLowerCase() === n.toLowerCase())) return setErr('That category already exists.')
    if (await addCategory(n)) {
      setName('')
      toast('Category added')
    }
  }
  return (
    <Page title="Categories" back>
      <Section title="Add a category">
        <div className="flex gap-2">
          <Input value={name} onChange={(e) => (setName(e.target.value), setErr(''))} maxLength={40} placeholder="e.g. Graphic novels" onKeyDown={(e) => e.key === 'Enter' && add()} aria-label="New category name" />
          <Button variant="primary" onClick={add} disabled={!name.trim()} aria-label="Add category">
            <Plus size={18} />
          </Button>
        </div>
        <FieldError msg={err} />
      </Section>
      <Section title="My categories">
        {data.categories.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line p-4 text-center text-sm text-muted">Categories you create appear here. You can also create one while adding a book.</p>
        ) : (
          <Card className="!p-0">
            <ul className="divide-y divide-line/60">
              {data.categories
                .slice()
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((c) => (
                  <li key={c.id} className="flex items-center gap-2 py-1 pl-4 pr-1">
                    <span className="flex-1">{c.name}</span>
                    <span className="text-xs text-muted">{count(c.name)} books</span>
                    <IconButton label={`Rename ${c.name}`} onClick={() => setEdit({ id: c.id, name: c.name })}>
                      <Pencil size={17} />
                    </IconButton>
                    <IconButton
                      label={`Delete ${c.name}`}
                      onClick={async () => {
                        if (await confirmDialog({ title: `Delete "${c.name}"?`, text: 'Books keep this category label until you change them.', confirm: 'Delete', danger: true })) deleteCategory(c.id)
                      }}
                    >
                      <Trash2 size={17} />
                    </IconButton>
                  </li>
                ))}
            </ul>
          </Card>
        )}
      </Section>
      <Section title="Built in">
        <div className="flex flex-wrap gap-1.5">
          {DEFAULT_CATEGORIES.map((c) => (
            <span key={c} className="rounded-full bg-surface-2 px-3 py-1.5 text-sm text-muted">{c}</span>
          ))}
        </div>
      </Section>
      <Sheet open={!!edit} onClose={() => setEdit(null)} title="Rename category" footer={<Button variant="primary" className="flex-1" onClick={async () => { if (edit && edit.name.trim()) { await renameCategory(edit.id, edit.name); setEdit(null); toast('Renamed') } }}>Save</Button>}>
        <Label label="Name" hint="Books in this category are updated too.">
          <Input value={edit?.name ?? ''} onChange={(e) => edit && setEdit({ ...edit, name: e.target.value })} maxLength={40} />
        </Label>
      </Sheet>
    </Page>
  )
}
