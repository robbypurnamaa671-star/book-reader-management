import { Minus, MoreVertical, Pause, Pencil, Play, Plus, Target, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { ActionSheet, Badge, Button, Card, Chip, Empty, FieldError, IconButton, Input, Label, Page, ProgressBar, Section, Sheet } from '../../components/ui'
import { adjustGoalManual, deleteGoal, restoreGoal, saveGoal, setGoalPaused, useData, validateGoal, type GoalInput } from '../../services/store'
import { toast } from '../../services/toast'
import { GOAL_METRICS, GOAL_PERIODS, type GoalMetric, type GoalPeriod, type ReadingGoal } from '../../types/models'
import { addDays, endOfMonth, fmtDate, fmtShort, todayISO } from '../../utils/date'
import { describeGoal, goalMessage, goalProgress, goalUnit } from '../../utils/goals'
import { METRIC_LABEL, PERIOD_LABEL } from '../../utils/labels'

const TEMPLATES: { label: string; g: Partial<GoalInput> }[] = [
  { label: '12 books this year', g: { metric: 'books', period: 'year', target: 12 } },
  { label: '20 pages every day', g: { metric: 'pages', period: 'day', target: 20 } },
  { label: '30 minutes daily', g: { metric: 'minutes', period: 'day', target: 30 } },
  { label: '3 books this month', g: { metric: 'books', period: 'month', target: 3 } },
  { label: '150 pages a week', g: { metric: 'pages', period: 'week', target: 150 } },
]

const blank = (): GoalInput => ({ title: '', metric: 'books', period: 'year', target: 12, startDate: todayISO(), endDate: endOfMonth(todayISO()), unitLabel: '', manualProgress: 0, paused: false })

export default function GoalsScreen() {
  const data = useData()
  const [edit, setEdit] = useState<GoalInput | null>(null)
  const [menu, setMenu] = useState<ReadingGoal | null>(null)
  const active = data.goals.filter((g) => !g.paused)
  const paused = data.goals.filter((g) => g.paused)
  const remove = async (g: ReadingGoal) => {
    await deleteGoal(g.id)
    toast('Goal deleted', 'ok', { label: 'Undo', run: () => restoreGoal(g) })
  }
  return (
    <Page title="Reading Goals" subtitle="Gentle targets, never pressure" actions={<IconButton label="New goal" onClick={() => setEdit(blank())}><Plus size={22} /></IconButton>}>
      {data.goals.length === 0 ? (
        <>
          <Empty icon={<Target size={34} className="text-gold" />} title="No goals yet" text="A goal is just a friendly compass. Pick one below or make your own." />
          <Section title="Ideas" className="mt-6">
            <div className="flex flex-wrap gap-2">
              {TEMPLATES.map((t) => (
                <Chip key={t.label} onClick={() => setEdit({ ...blank(), ...t.g })}>
                  {t.label}
                </Chip>
              ))}
              <Chip onClick={() => setEdit({ ...blank(), metric: 'custom', period: 'range', target: 5 })}>Custom goal</Chip>
            </div>
          </Section>
        </>
      ) : (
        <>
          {active.map((g) => (
            <GoalCard key={g.id} g={g} onMenu={() => setMenu(g)} />
          ))}
          {paused.length > 0 && (
            <Section title="Paused" className="mt-6">
              {paused.map((g) => (
                <GoalCard key={g.id} g={g} onMenu={() => setMenu(g)} />
              ))}
            </Section>
          )}
          <Button variant="secondary" className="mt-2 w-full" icon={<Plus size={18} />} onClick={() => setEdit(blank())}>
            Add a goal
          </Button>
        </>
      )}
      <p className="mt-8 text-center text-xs text-muted">Goals use your logged pages, sessions and finished books. No streaks, no nagging.</p>
      <GoalSheet value={edit} onClose={() => setEdit(null)} />
      <ActionSheet
        open={!!menu}
        onClose={() => setMenu(null)}
        title={menu ? describeGoal(menu) : ''}
        actions={
          menu
            ? [
                { label: 'Edit goal', icon: <Pencil size={18} />, onClick: () => setEdit({ ...menu }) },
                { label: menu.paused ? 'Resume goal' : 'Pause goal', icon: menu.paused ? <Play size={18} /> : <Pause size={18} />, onClick: () => setGoalPaused(menu.id, !menu.paused) },
                { label: 'Delete goal', icon: <Trash2 size={18} />, danger: true, onClick: () => remove(menu) },
              ]
            : []
        }
      />
    </Page>
  )
}

function GoalCard({ g, onMenu }: { g: ReadingGoal; onMenu: () => void }) {
  const data = useData()
  const p = goalProgress(g, data)
  const deadline = g.period === 'day' ? 'Today' : p.ended ? `Ended ${fmtDate(p.window.end)}` : `Until ${fmtShort(p.window.end)} · ${p.daysLeft} day${p.daysLeft === 1 ? '' : 's'} left`
  return (
    <Card className="mb-3">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone={g.paused ? 'muted' : p.done ? 'good' : 'accent'}>{g.paused ? 'Paused' : p.done ? 'Reached' : PERIOD_LABEL[g.period]}</Badge>
            <span className="text-xs text-muted">{deadline}</span>
          </div>
          <h3 className="serif mt-2 text-lg font-semibold leading-snug">{describeGoal(g)}</h3>
        </div>
        <IconButton label="Goal options" onClick={onMenu} className="-mr-2 -mt-1">
          <MoreVertical size={20} />
        </IconButton>
      </div>
      <div className="mt-3 flex items-end justify-between">
        <div>
          <span className="text-3xl font-semibold tabular-nums">{p.current}</span>
          <span className="text-muted"> / {p.target} {goalUnit(g)}</span>
        </div>
        <span className="text-lg font-semibold tabular-nums">{p.pct}%</span>
      </div>
      <ProgressBar pct={p.pct} className="mt-2 h-2.5" tone={p.done ? 'good' : 'accent'} />
      <p className="mt-2 text-sm text-muted">{goalMessage(p, g.paused)}</p>
      {g.metric === 'custom' && !g.paused && (
        <div className="mt-3 flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => adjustGoalManual(g.id, -1)} aria-label="Decrease by one" disabled={g.manualProgress <= 0}>
            <Minus size={16} />
          </Button>
          <Button size="sm" variant="primary" onClick={() => adjustGoalManual(g.id, 1)} icon={<Plus size={16} />}>
            Add 1 {goalUnit(g, 1)}
          </Button>
        </div>
      )}
    </Card>
  )
}

function GoalSheet({ value, onClose }: { value: GoalInput | null; onClose: () => void }) {
  const [g, setG] = useState<GoalInput>(blank())
  const [key, setKey] = useState<GoalInput | null>(null)
  const [targetRaw, setTargetRaw] = useState('')
  const [err, setErr] = useState('')
  if (value && key !== value) {
    setKey(value)
    setG(value)
    setTargetRaw(String(value.target))
    setErr('')
  }
  const set = (p: Partial<GoalInput>) => (setG({ ...g, ...p }), setErr(''))
  const save = async () => {
    const next = { ...g, target: Number(targetRaw) }
    const e = validateGoal(next)
    if (e) return setErr(e)
    if (await saveGoal(next)) {
      toast(g.id ? 'Goal updated' : 'Goal added')
      onClose()
    }
  }
  const periods: GoalPeriod[] = g.metric === 'books' ? ['week', 'month', 'year', 'range'] : g.metric === 'custom' ? ['day', 'week', 'month', 'year', 'range'] : [...GOAL_PERIODS]
  return (
    <Sheet open={!!value} onClose={onClose} title={g.id ? 'Edit goal' : 'New goal'} footer={<Button variant="primary" className="flex-1" onClick={save}>{g.id ? 'Save goal' : 'Create goal'}</Button>}>
      {!g.id && (
        <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4">
          {TEMPLATES.map((t) => (
            <Chip key={t.label} onClick={() => (setG({ ...blank(), ...t.g }), setTargetRaw(String(t.g.target)))}>{t.label}</Chip>
          ))}
        </div>
      )}
      <Label label="What to measure" group>
        <div className="flex flex-wrap gap-2">
          {GOAL_METRICS.map((m: GoalMetric) => (
            <Chip key={m} active={g.metric === m} onClick={() => set({ metric: m, period: m === 'books' && g.period === 'day' ? 'month' : g.period })}>
              {METRIC_LABEL[m]}
            </Chip>
          ))}
        </div>
      </Label>
      <Label label="Period" group>
        <div className="flex flex-wrap gap-2">
          {periods.map((p) => (
            <Chip key={p} active={g.period === p} onClick={() => set({ period: p, startDate: g.startDate || todayISO(), endDate: g.endDate || addDays(todayISO(), 30) })}>
              {PERIOD_LABEL[p]}
            </Chip>
          ))}
        </div>
      </Label>
      {g.period === 'range' && (
        <div className="grid grid-cols-2 gap-3">
          <Label label="Start">
            <Input type="date" value={g.startDate} onChange={(e) => set({ startDate: e.target.value })} />
          </Label>
          <Label label="Deadline">
            <Input type="date" value={g.endDate} min={g.startDate} onChange={(e) => set({ endDate: e.target.value })} />
          </Label>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Label label="Target">
          <Input inputMode="numeric" value={targetRaw} onChange={(e) => (setTargetRaw(e.target.value.replace(/\D/g, '').slice(0, 6)), setErr(''))} />
        </Label>
        {g.metric === 'custom' && (
          <Label label="Unit">
            <Input value={g.unitLabel} onChange={(e) => set({ unitLabel: e.target.value })} placeholder="e.g. chapters" maxLength={20} />
          </Label>
        )}
      </div>
      <Label label={g.metric === 'custom' ? 'Describe the goal' : 'Name (optional)'}>
        <Input value={g.title} onChange={(e) => set({ title: e.target.value })} maxLength={80} placeholder={g.metric === 'custom' ? 'e.g. Read every essay in my anthology' : describeGoal({ ...g, target: Number(targetRaw) || 1 } as ReadingGoal)} />
      </Label>
      {g.metric === 'custom' && <p className="mb-3 text-xs text-muted">Custom goals are counted by hand with the + button on the goal.</p>}
      <FieldError msg={err} />
    </Sheet>
  )
}
