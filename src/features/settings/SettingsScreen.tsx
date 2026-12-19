import { Bell, Database, Info, Monitor, Moon, ShieldCheck, Sun, Tags, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Card, confirmDialog, Input, Label, MenuRow, Page, Section, Segmented, Toggle } from '../../components/ui'
import { forgetAllCovers } from '../../services/covers'
import { clearAllData, setPrefs, useData, usePrefs } from '../../services/store'
import { toast } from '../../services/toast'
import { syncReminders } from '../../services/notifications'
import { cx } from '../../utils/util'

const THEMES = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
] as const

export default function SettingsScreen() {
  const prefs = usePrefs()
  const data = useData()
  const nav = useNavigate()
  const erase = async () => {
    if (!(await confirmDialog({ title: 'Erase all data?', text: `This deletes ${data.books.length} books, ${data.notes.length} notes, ${data.sessions.length} sessions, your goals and settings from this device. Export a backup first if you might want them back.`, confirm: 'Continue', danger: true }))) return
    if (!(await confirmDialog({ title: 'Are you sure?', text: 'This cannot be undone.', confirm: 'Erase everything', danger: true }))) return
    if (await clearAllData()) {
      forgetAllCovers()
      syncReminders([], null)
      toast('All data erased')
      nav('/', { replace: true })
    } else toast('Could not erase the data.', 'error')
  }
  return (
    <Page title="Settings" back>
      <Section title="You">
        <Label label="Your name" hint="Used only for the greeting on Home.">
          <Input value={prefs.readerName} onChange={(e) => setPrefs({ readerName: e.target.value })} maxLength={40} placeholder="Reader" />
        </Label>
      </Section>
      <Section title="Appearance">
        <div className="mb-4 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Theme">
          {THEMES.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={prefs.theme === value}
              onClick={() => setPrefs({ theme: value })}
              className={cx('flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border text-sm', prefs.theme === value ? 'border-accent bg-accent-soft font-semibold text-accent-strong' : 'border-line bg-surface text-muted')}
            >
              <Icon size={20} />
              {label}
            </button>
          ))}
        </div>
        <Label label="Text size" group>
          <Segmented
            value={prefs.fontSize}
            onChange={(v) => setPrefs({ fontSize: v })}
            options={[
              { value: 'small', label: <span className="text-xs">A</span> },
              { value: 'default', label: <span className="text-sm">A</span> },
              { value: 'large', label: <span className="text-base">A</span> },
              { value: 'xlarge', label: <span className="text-lg">A</span> },
            ]}
          />
        </Label>
        <Card className="!py-1">
          <Toggle checked={prefs.reducedMotion} onChange={(v) => setPrefs({ reducedMotion: v })} label="Reduce motion" hint="Turns off animations and transitions." />
        </Card>
      </Section>
      <Section title="Reading">
        <Card className="!p-0">
          <div className="divide-y divide-line/60">
            <MenuRow icon={<Bell size={20} />} title="Reading reminders" sub={data.reminders.some((r) => r.enabled) ? `${data.reminders.filter((r) => r.enabled).length} on` : 'Off'} onClick={() => nav('/settings/reminders')} />
            <MenuRow icon={<Tags size={20} />} title="Categories" sub={`${data.categories.length} custom`} onClick={() => nav('/settings/categories')} />
          </div>
        </Card>
      </Section>
      <Section title="Data & privacy">
        <Card className="!p-0">
          <div className="divide-y divide-line/60">
            <MenuRow icon={<Database size={20} />} title="Backup, import & export" sub="JSON backup, CSV export, restore" onClick={() => nav('/settings/data')} />
            <MenuRow icon={<ShieldCheck size={20} />} title="Privacy" sub="All data stays on this device" onClick={() => nav('/settings/privacy')} />
          </div>
        </Card>
        <button type="button" onClick={erase} className="mt-3 flex min-h-12 w-full items-center gap-3 rounded-2xl px-4 text-left text-danger active:bg-danger/10">
          <Trash2 size={20} /> Erase all data
        </button>
      </Section>
      <Section title="About">
        <Card className="flex items-start gap-3">
          <Info size={20} className="mt-0.5 shrink-0 text-gold" />
          <div className="text-sm">
            <div className="font-semibold">Book Reader Management 1.0.0</div>
            <p className="mt-1 text-muted">Read more. Remember more. Enjoy every page. A private, offline reading companion. No account, no ads, no tracking.</p>
          </div>
        </Card>
      </Section>
    </Page>
  )
}
