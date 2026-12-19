import { Bell, CalendarDays, Layers, Lightbulb, NotebookPen, Settings, ShieldCheck, Timer } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Card, MenuRow, Page } from '../../components/ui'
import { useData } from '../../services/store'

export default function MoreScreen() {
  const nav = useNavigate()
  const d = useData()
  const rows = [
    { icon: <Timer size={20} />, title: 'Reading Sessions', sub: `${d.sessions.length} recorded`, to: '/sessions' },
    { icon: <NotebookPen size={20} />, title: 'Notes & Highlights', sub: `${d.notes.length} saved`, to: '/notes' },
    { icon: <Layers size={20} />, title: 'Collections', sub: `${d.collections.length} lists + 4 automatic`, to: '/collections' },
    { icon: <CalendarDays size={20} />, title: 'Reading Calendar', sub: 'Your reading days at a glance', to: '/calendar' },
    { icon: <Lightbulb size={20} />, title: 'Books to Discover', sub: 'Your personal wishlist', to: '/wishlist' },
    { icon: <Bell size={20} />, title: 'Reading Reminders', sub: `${d.reminders.filter((r) => r.enabled).length} on`, to: '/settings/reminders' },
  ]
  return (
    <Page title="More" back>
      <Card className="!p-0">
        <div className="divide-y divide-line/60">
          {rows.map((r) => (
            <MenuRow key={r.to} icon={r.icon} title={r.title} sub={r.sub} onClick={() => nav(r.to)} />
          ))}
        </div>
      </Card>
      <Card className="mt-4 !p-0">
        <div className="divide-y divide-line/60">
          <MenuRow icon={<Settings size={20} />} title="Settings" sub="Appearance, data, categories" onClick={() => nav('/settings')} />
          <MenuRow icon={<ShieldCheck size={20} />} title="Privacy" sub="Everything stays on this device" onClick={() => nav('/settings/privacy')} />
        </div>
      </Card>
    </Page>
  )
}
