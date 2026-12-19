import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useBackHandler } from '../services/back'
import { dismiss, useToasts } from '../services/toast'
import { cx } from '../utils/util'

// ---------- layout ----------

export function Page({
  title, subtitle, back, actions, children, wide, noPad,
}: {
  title: ReactNode
  subtitle?: ReactNode
  back?: boolean | string
  actions?: ReactNode
  children: ReactNode
  wide?: boolean
  noPad?: boolean
}) {
  const nav = useNavigate()
  return (
    <div className="flex min-h-full flex-col">
      <header className="pt-safe sticky top-0 z-20 border-b border-line/50 bg-bg/90 backdrop-blur">
        <div className="mx-auto flex min-h-14 max-w-3xl items-center gap-1 px-2">
          {back ? (
            <IconButton label="Back" onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))}>
              <ChevronLeft size={24} />
            </IconButton>
          ) : (
            <span className="w-2" />
          )}
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[1.0625rem] font-semibold leading-tight">{title}</h1>
            {subtitle && <p className="truncate text-xs text-muted">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-1">{actions}</div>
        </div>
      </header>
      <main className={cx('anim-page mx-auto w-full flex-1 pb-32', wide ? 'max-w-5xl' : 'max-w-3xl', !noPad && 'px-4 pt-4')}>{children}</main>
    </div>
  )
}

export function Section({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('mb-6', className)}>
      {(title || action) && (
        <div className="mb-2 flex items-center justify-between gap-2">
          {title && <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function Card({ children, className, onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  const cls = cx('card-shadow min-w-0 rounded-3xl border border-line/70 bg-surface p-4', onClick && 'w-full text-left transition active:scale-[0.99] active:bg-surface-2', className)
  if (onClick)
    return (
      <button type="button" className={cls} onClick={onClick}>
        {children}
      </button>
    )
  return <div className={cls}>{children}</div>
}

// ---------- buttons ----------

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

export function Button({
  variant = 'secondary', size = 'md', className, children, icon, ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' | 'lg'; icon?: ReactNode }) {
  return (
    <button
      type="button"
      {...rest}
      className={cx(
        'inline-flex select-none items-center justify-center gap-2 rounded-2xl font-medium transition active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40',
        size === 'sm' && 'min-h-10 px-3.5 text-sm',
        size === 'md' && 'min-h-12 px-5 text-[0.9375rem]',
        size === 'lg' && 'min-h-14 px-6 text-base',
        variant === 'primary' && 'bg-accent text-accent-ink',
        variant === 'secondary' && 'border border-line bg-surface-2 text-ink',
        variant === 'ghost' && 'text-ink active:bg-surface-2',
        variant === 'danger' && 'bg-danger/10 text-danger',
        className,
      )}
    >
      {icon}
      {children}
    </button>
  )
}

export function IconButton({ label, children, className, active, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={cx(
        'inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition active:scale-95 disabled:opacity-30',
        active ? 'bg-accent text-accent-ink' : 'text-ink active:bg-surface-2',
        className,
      )}
    >
      {children}
    </button>
  )
}

// ---------- form ----------

/** Form row. Use `group` for button groups, which must not sit inside a <label>. */
export function Label({ label, hint, children, group }: { label: string; hint?: string; children: ReactNode; group?: boolean }) {
  const Tag = group ? 'div' : 'label'
  return (
    <Tag className="mb-4 block" {...(group ? { role: 'group', 'aria-label': label } : {})}>
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </Tag>
  )
}

const inputCls = 'w-full rounded-2xl border border-line bg-surface px-3.5 text-base text-ink outline-none placeholder:text-muted/70 focus:border-accent'

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(inputCls, 'min-h-12', props.className)} />
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...props} className={cx(inputCls, 'py-2.5 leading-snug', props.className)} />
}

export function Select<T extends string>({
  value, onChange, options, className,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string }[]
  className?: string
}) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as T)} className={cx(inputCls, 'min-h-12 appearance-none pr-8', className)}
      style={{ backgroundImage: 'linear-gradient(45deg,transparent 50%,currentColor 50%),linear-gradient(135deg,currentColor 50%,transparent 50%)', backgroundPosition: 'calc(100% - 18px) 50%, calc(100% - 13px) 50%', backgroundSize: '5px 5px', backgroundRepeat: 'no-repeat' }}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

export function Segmented<T extends string>({
  value, onChange, options, className,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: ReactNode }[]
  className?: string
}) {
  return (
    <div className={cx('flex rounded-xl border border-line bg-surface-2 p-1', className)} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={cx(
            'min-h-10 flex-1 truncate rounded-xl px-2 text-sm font-medium transition',
            o.value === value ? 'bg-surface text-ink shadow-sm' : 'text-muted',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Chip({ active, onClick, children, className }: { active?: boolean; onClick?: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        'inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm transition active:scale-95',
        active ? 'border-accent bg-accent-soft font-medium text-accent-strong' : 'border-line bg-surface text-muted',
        className,
      )}
    >
      {children}
    </button>
  )
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex w-full items-center gap-3 py-3 text-left">
      <span className="flex-1">
        <span className="block text-[0.9375rem]">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
      <span className={cx('relative h-7 w-12 rounded-full transition', checked ? 'bg-accent' : 'bg-line')}>
        <span className={cx('absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-6' : 'left-1')} />
      </span>
    </button>
  )
}

export function Badge({ children, tone = 'muted', className }: { children: ReactNode; tone?: 'muted' | 'accent' | 'gold' | 'sage' | 'warn' | 'danger' | 'good'; className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-md px-2 text-xs font-medium',
        tone === 'muted' && 'bg-surface-2 text-muted',
        tone === 'accent' && 'bg-accent-soft text-accent-strong',
        tone === 'gold' && 'bg-gold-soft text-gold-ink', tone === 'sage' && 'bg-sage-soft text-accent-strong',
        tone === 'good' && 'bg-good/12 text-good',
        tone === 'warn' && 'bg-warn/15 text-warn',
        tone === 'danger' && 'bg-danger/15 text-danger',
        className,
      )}
    >
      {children}
    </span>
  )
}

export function Empty({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-line px-6 py-10 text-center">
      {icon && <div className="mb-3 text-muted">{icon}</div>}
      <p className="font-medium">{title}</p>
      {text && <p className="mt-1 max-w-xs text-sm text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

// ---------- overlays ----------

export function Sheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  useBackHandler(open, onClose)
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true">
      <div className="anim-fade absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="anim-sheet pb-safe relative flex max-h-[90dvh] w-full max-w-xl flex-col rounded-t-3xl border-t border-line bg-surface shadow-2xl sm:mb-6 sm:rounded-3xl sm:border">
        <div className="flex items-center gap-2 px-4 pb-1 pt-3">
          <div className="min-w-0 flex-1 truncate text-base font-semibold">{title}</div>
          <IconButton label="Close" onClick={onClose}>
            <X size={20} />
          </IconButton>
        </div>
        <div className="overflow-y-auto px-4 pb-4">{children}</div>
        {footer && <div className="flex gap-2 border-t border-line px-4 py-3">{footer}</div>}
      </div>
    </div>
  )
}

interface ConfirmState {
  title: string
  text?: string
  confirm: string
  danger?: boolean
  resolve: (ok: boolean) => void
}
let openConfirm: ((s: ConfirmState) => void) | null = null

export function confirmDialog(o: { title: string; text?: string; confirm?: string; danger?: boolean }): Promise<boolean> {
  return new Promise((resolve) => {
    if (!openConfirm) return resolve(false)
    openConfirm({ confirm: 'OK', ...o, resolve })
  })
}

export function ConfirmHost() {
  const [s, setS] = useState<ConfirmState | null>(null)
  useEffect(() => {
    openConfirm = setS
    return () => {
      openConfirm = null
    }
  }, [])
  const close = (ok: boolean) => {
    s?.resolve(ok)
    setS(null)
  }
  useBackHandler(!!s, () => close(false))
  if (!s) return null
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-6" role="alertdialog" aria-modal="true">
      <div className="anim-fade absolute inset-0 bg-black/55" onClick={() => close(false)} />
      <div className="anim-pop relative w-full max-w-sm rounded-2xl border border-line bg-surface p-5 shadow-2xl">
        <h3 className="text-lg font-semibold">{s.title}</h3>
        {s.text && <p className="mt-2 text-sm text-muted">{s.text}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => close(false)}>
            Cancel
          </Button>
          <Button variant={s.danger ? 'danger' : 'primary'} onClick={() => close(true)}>
            {s.confirm}
          </Button>
        </div>
      </div>
    </div>
  )
}

export function ActionSheet({
  open, onClose, title, actions,
}: {
  open: boolean
  onClose: () => void
  title?: string
  actions: { label: string; icon?: ReactNode; danger?: boolean; onClick: () => void }[]
}) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="flex flex-col">
        {actions.map((a) => (
          <button
            key={a.label}
            type="button"
            onClick={() => {
              onClose()
              a.onClick()
            }}
            className={cx('flex min-h-12 items-center gap-3 rounded-xl px-2 text-left text-[0.9375rem] active:bg-surface-2', a.danger && 'text-danger')}
          >
            {a.icon}
            {a.label}
          </button>
        ))}
      </div>
    </Sheet>
  )
}

export function Toasts() {
  const list = useToasts()
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(76px+var(--sab))] z-[70] flex flex-col items-center gap-2 px-4">
      {list.map((t) => (
        <div
          key={t.id}
          className={cx(
            'anim-pop pointer-events-auto flex max-w-md items-center gap-3 rounded-xl px-4 py-3 text-sm shadow-lg',
            t.tone === 'error' ? 'bg-danger text-white' : 'bg-ink text-bg',
          )}
        >
          <span className="flex-1">{t.text}</span>
          {t.action && (
            <button
              type="button"
              className="font-semibold uppercase tracking-wide text-gold"
              onClick={() => {
                t.action!.run()
                dismiss(t.id)
              }}
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

// ---------- extras ----------

export function FieldError({ msg }: { msg?: string }) {
  if (!msg) return null
  return (
    <span role="alert" className="mt-1 block text-xs font-medium text-danger">
      {msg}
    </span>
  )
}

/** Decimal number field. Keeps the raw text so "7." or "7,2" can be typed naturally. */
export function NumberInput({
  value, onChange, unit, placeholder, invalid, id, decimal = true, negative = false, ariaLabel,
}: {
  value: string
  onChange: (raw: string) => void
  unit?: string
  placeholder?: string
  invalid?: boolean
  id?: string
  decimal?: boolean
  negative?: boolean
  ariaLabel?: string
}) {
  return (
    <div className={cx('flex h-11 min-w-0 items-center rounded-xl border bg-surface px-3 focus-within:border-accent', invalid ? 'border-danger' : 'border-line')}>
      <input
        id={id}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        inputMode={decimal ? (negative ? 'text' : 'decimal') : 'numeric'}
        autoComplete="off"
        enterKeyHint="next"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(negative ? /[^\d.,-]/g : /[^\d.,]/g, '').slice(0, 14))}
        onFocus={(e) => setTimeout(() => e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300)}
        className="min-w-0 flex-1 bg-transparent text-[0.9375rem] text-ink outline-none placeholder:text-muted/60"
      />
      {unit && <span className="ml-2 shrink-0 text-sm text-muted">{unit}</span>}
    </div>
  )
}

export function Notice({ tone = 'info', title, children, className, icon }: { tone?: 'info' | 'warn' | 'danger' | 'tip'; title?: ReactNode; children: ReactNode; className?: string; icon?: ReactNode }) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : undefined}
      className={cx(
        'flex gap-3 rounded-2xl border p-3.5 text-sm leading-relaxed',
        tone === 'info' && 'border-accent/20 bg-accent-soft/60 text-ink',
        tone === 'tip' && 'border-gold/30 bg-gold-soft/70 text-ink',
        tone === 'warn' && 'border-warn/30 bg-warn/10 text-ink',
        tone === 'danger' && 'border-danger/30 bg-danger/10 text-ink',
        className,
      )}
    >
      {icon && <span className={cx('mt-0.5 shrink-0', tone === 'warn' && 'text-warn', tone === 'danger' && 'text-danger', tone === 'info' && 'text-accent', tone === 'tip' && 'text-gold-ink')}>{icon}</span>}
      <div className="min-w-0 flex-1">
        {title && <div className="mb-0.5 font-semibold">{title}</div>}
        {children}
      </div>
    </div>
  )
}

export function ProgressBar({ pct, className, tone = 'accent' }: { pct: number; className?: string; tone?: 'accent' | 'good' | 'warn' | 'danger' }) {
  return (
    <div className={cx('h-2 w-full overflow-hidden rounded-full bg-surface-2', className)} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div
        className={cx('bar-fill h-full rounded-full', { accent: 'bg-accent', good: 'bg-good', warn: 'bg-warn', danger: 'bg-danger' }[tone])}
        style={{ width: `${Math.max(pct > 0 ? 3 : 0, Math.min(100, pct))}%` }}
      />
    </div>
  )
}

export function Stat({ label, value, sub, className, icon }: { label: string; value: ReactNode; sub?: ReactNode; className?: string; icon?: ReactNode }) {
  return (
    <div className={cx('card-shadow rounded-2xl border border-line bg-surface p-3.5', className)}>
      <div className="flex items-center gap-1.5 text-xs text-muted">
        {icon}
        {label}
      </div>
      <div className="mt-1 truncate text-xl font-bold tracking-tight">{value}</div>
      {sub && <div className="mt-0.5 line-clamp-2 text-xs text-muted">{sub}</div>}
    </div>
  )
}

/** Tappable list row with chevron, used for menus. */
export function MenuRow({ icon, title, sub, onClick, right }: { icon?: ReactNode; title: ReactNode; sub?: ReactNode; onClick: () => void; right?: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left transition active:bg-surface-2">
      {icon && <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-strong">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[0.9375rem] font-medium">{title}</span>
        {sub && <span className="block truncate text-xs text-muted">{sub}</span>}
      </span>
      {right}
      <ChevronRight size={18} className="shrink-0 text-muted" />
    </button>
  )
}
