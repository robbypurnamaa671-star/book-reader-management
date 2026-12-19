import { Bell, BellOff, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button, Card, Chip, Empty, IconButton, Input, Label, Notice, Page, Sheet, Toggle } from '../../components/ui'
import { ensurePermission, notificationsSupported, permissionState, reminderBody, syncReminders } from '../../services/notifications'
import { deleteReminder, getData, saveReminder, useData } from '../../services/store'
import { toast } from '../../services/toast'
import { REMINDER_KINDS, type ReadingReminder, type ReminderKind } from '../../types/models'
import { REMINDER_DEFAULT_MESSAGE, REMINDER_LABEL } from '../../utils/labels'
import { continueBook } from '../../utils/stats'
import { cx } from '../../utils/util'

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const ALL = [0, 1, 2, 3, 4, 5, 6]
const resync = () => {
  const d = getData()
  return syncReminders(d.reminders, continueBook(d.books))
}

export default function RemindersScreen() {
  const data = useData()
  const [perm, setPerm] = useState<'granted' | 'denied' | 'prompt' | 'unsupported'>('prompt')
  const [edit, setEdit] = useState<Partial<ReadingReminder> | null>(null)
  useEffect(() => {
    permissionState().then(setPerm)
  }, [])
  const supported = notificationsSupported()
  const toggle = async (r: ReadingReminder, on: boolean) => {
    if (on && supported && !(await ensurePermission())) {
      setPerm(await permissionState())
      return toast('Notifications are not allowed. You can allow them in Android settings.', 'error')
    }
    await saveReminder({ ...r, enabled: on })
    await resync()
  }
  const current = continueBook(data.books)
  return (
    <Page title="Reading Reminders" back actions={<IconButton label="New reminder" onClick={() => setEdit({})}><Plus size={22} /></IconButton>}>
      {!supported && (
        <Notice tone="tip" className="mb-4" icon={<BellOff size={18} />}>
          Reminders are delivered by the Android app. In this browser preview they are saved but no notification is shown.
        </Notice>
      )}
      {supported && perm === 'denied' && (
        <Notice tone="warn" className="mb-4" icon={<BellOff size={18} />}>
          Notifications are blocked for this app. Allow them in Android Settings › Apps › Book Reader Management › Notifications.
        </Notice>
      )}
      {data.reminders.length === 0 ? (
        <Empty
          icon={<Bell size={32} />}
          title="No reminders"
          text="Reminders are optional and fully under your control. Nothing is sent unless you create one and allow notifications."
          action={<Button variant="primary" onClick={() => setEdit({})}>Create a reminder</Button>}
        />
      ) : (
        <div className="flex flex-col gap-2">
          {data.reminders.map((r) => (
            <Card key={r.id} className="!p-3.5">
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => setEdit(r)} className="min-w-0 flex-1 text-left">
                  <div className="text-2xl font-semibold tabular-nums">{r.time}</div>
                  <div className="font-medium">{REMINDER_LABEL[r.kind]}</div>
                  <div className="text-xs text-muted">{r.days.length === 7 ? 'Every day' : r.days.map((d) => DAY[d]).join(', ')}</div>
                  <div className="mt-1 truncate text-sm italic text-muted">{reminderBody(r, current)}</div>
                </button>
                <div className="w-14">
                  <Toggle checked={r.enabled} onChange={(v) => toggle(r, v)} label={r.enabled ? 'On' : 'Off'} />
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
      <ReminderSheet value={edit} onClose={() => setEdit(null)} onSaved={resync} />
    </Page>
  )
}

function ReminderSheet({ value, onClose, onSaved }: { value: Partial<ReadingReminder> | null; onClose: () => void; onSaved: () => void }) {
  const [r, setR] = useState<Partial<ReadingReminder>>({})
  const [key, setKey] = useState<Partial<ReadingReminder> | null>(null)
  if (value && key !== value) {
    setKey(value)
    setR({ kind: 'read', time: '20:30', days: ALL, message: '', enabled: true, ...value })
  }
  const set = (p: Partial<ReadingReminder>) => setR({ ...r, ...p })
  const save = async () => {
    if (!r.days?.length) return toast('Choose at least one day.', 'error')
    let enabled = r.enabled ?? true
    if (enabled && notificationsSupported() && !(await ensurePermission())) {
      enabled = false
      toast('Saved, but notifications are not allowed, so it is off.', 'error')
    }
    const rec = await saveReminder({ id: r.id, kind: r.kind as ReminderKind, time: r.time!, days: r.days, enabled, message: r.message ?? '' })
    if (!rec) return toast('Check the time.', 'error')
    await onSaved()
    onClose()
  }
  return (
    <Sheet
      open={!!value}
      onClose={onClose}
      title={r.id ? 'Edit reminder' : 'New reminder'}
      footer={
        <>
          {r.id && (
            <IconButton label="Delete reminder" className="text-danger" onClick={async () => (await deleteReminder(r.id!), await onSaved(), onClose())}>
              <Trash2 size={20} />
            </IconButton>
          )}
          <Button variant="primary" className="flex-1" onClick={save}>Save</Button>
        </>
      }
    >
      <Label label="Type" group>
        <div className="flex flex-wrap gap-2">
          {REMINDER_KINDS.map((k) => (
            <Chip key={k} active={r.kind === k} onClick={() => set({ kind: k })}>
              {REMINDER_LABEL[k]}
            </Chip>
          ))}
        </div>
      </Label>
      <Label label="Time">
        <Input type="time" value={r.time ?? '20:30'} onChange={(e) => set({ time: e.target.value || '20:30' })} />
      </Label>
      <Label label="Days" group>
        <div className="flex flex-wrap gap-1.5">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => {
            const on = r.days?.includes(d)
            return (
              <button key={d} type="button" aria-pressed={on} onClick={() => set({ days: on ? r.days!.filter((x) => x !== d) : [...(r.days ?? []), d].sort() })} className={cx('h-11 min-w-11 rounded-xl border px-2 text-sm', on ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface text-muted')}>
                {DAY[d]}
              </button>
            )
          })}
        </div>
      </Label>
      <Label label="Message (optional)">
        <Input value={r.message ?? ''} onChange={(e) => set({ message: e.target.value })} maxLength={120} placeholder={REMINDER_DEFAULT_MESSAGE[(r.kind as ReminderKind) ?? 'read']} />
      </Label>
    </Sheet>
  )
}
