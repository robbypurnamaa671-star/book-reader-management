import { App as CapApp } from '@capacitor/app'
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { Keyboard } from '@capacitor/keyboard'
import { ChartNoAxesColumn, House, LibraryBig, Target, Timer } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { HashRouter, Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router'
import { ConfirmHost, Toasts } from './components/ui'
import Onboarding from './screens/Onboarding'
import { popBackHandler } from './services/back'
import { syncReminders } from './services/notifications'
import { bookById, getData, startupDropped, useActive, usePrefs, useStorageError } from './services/store'
import { toast } from './services/toast'
import { useNow } from './hooks/useNow'
import { fmtClock } from './utils/date'
import { continueBook } from './utils/stats'
import { elapsedMs } from './utils/timer'
import { cx } from './utils/util'
import Home from './features/dashboard/HomeScreen'
import Library from './features/library/LibraryScreen'

const loaders = {
  BookForm: () => import('./features/library/BookForm'),
  BookDetails: () => import('./features/book-details/BookDetailsScreen'),
  Review: () => import('./features/book-details/ReviewScreen'),
  Goals: () => import('./features/reading-goals/GoalsScreen'),
  Insights: () => import('./features/insights/InsightsScreen'),
  Calendar: () => import('./features/reading-history/CalendarScreen'),
  Sessions: () => import('./features/reading-sessions/SessionsScreen'),
  SessionRun: () => import('./features/reading-sessions/SessionRunScreen'),
  SessionDone: () => import('./features/reading-sessions/SessionDoneScreen'),
  Notes: () => import('./features/reading-notes/NotesScreen'),
  NoteEditor: () => import('./features/reading-notes/NoteEditor'),
  Collections: () => import('./features/collections/CollectionsScreen'),
  Collection: () => import('./features/collections/CollectionScreen'),
  Wishlist: () => import('./features/collections/WishlistScreen'),
  More: () => import('./features/settings/MoreScreen'),
  Settings: () => import('./features/settings/SettingsScreen'),
  Privacy: () => import('./features/settings/PrivacyScreen'),
  Data: () => import('./features/settings/DataScreen'),
  Reminders: () => import('./features/settings/RemindersScreen'),
  Categories: () => import('./features/settings/CategoriesScreen'),
}
const L = Object.fromEntries(Object.entries(loaders).map(([k, v]) => [k, lazy(v)])) as unknown as { [K in keyof typeof loaders]: React.LazyExoticComponent<React.ComponentType> }

const TABS = [
  { to: '/', label: 'Home', icon: House, match: (p: string) => p === '/' || p.startsWith('/more') || p.startsWith('/settings') || p.startsWith('/sessions') || p.startsWith('/notes') || p.startsWith('/wishlist') },
  { to: '/library', label: 'Library', icon: LibraryBig, match: (p: string) => p.startsWith('/library') || p.startsWith('/book') || p.startsWith('/collections') },
  { to: '/goals', label: 'Goals', icon: Target, match: (p: string) => p.startsWith('/goals') },
  { to: '/insights', label: 'Insights', icon: ChartNoAxesColumn, match: (p: string) => p.startsWith('/insights') || p.startsWith('/calendar') },
]
const ROOTS = new Set(TABS.map((t) => t.to))
const FULLSCREEN = [/^\/session$/, /^\/session\/done/, /^\/book\/new/, /^\/book\/[^/]+\/edit/, /^\/book\/[^/]+\/review/, /^\/notes\/new/, /^\/notes\/[^/]+\/edit/]

function useAppearance() {
  const { theme, fontSize, reducedMotion } = usePrefs()
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches)
      document.documentElement.classList.toggle('dark', dark)
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#121815' : '#f5f1e8')
      if (Capacitor.isNativePlatform()) SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {})
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
  useEffect(() => {
    const root = document.documentElement
    for (const s of ['small', 'large', 'xlarge']) root.classList.toggle(`fs-${s}`, fontSize === s)
  }, [fontSize])
  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reducedMotion)
  }, [reducedMotion])
}

function useAndroidBack() {
  const nav = useNavigate()
  const loc = useLocation()
  const path = useRef(loc.pathname)
  useEffect(() => {
    path.current = loc.pathname
  }, [loc.pathname])
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const sub = CapApp.addListener('backButton', ({ canGoBack }) => {
      if (popBackHandler()) return
      // Screens with unsaved input handle back themselves.
      if (window.dispatchEvent(new CustomEvent('app-back', { cancelable: true })) === false) return
      const p = path.current
      if (p === '/') CapApp.exitApp()
      else if (ROOTS.has(p) || !canGoBack) nav('/', { replace: true })
      else nav(-1)
    })
    return () => {
      sub.then((s) => s.remove())
    }
  }, [nav])
}

/** Hide the bottom navigation while the on-screen keyboard is open. */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      const a = Keyboard.addListener('keyboardWillShow', () => setOpen(true))
      const b = Keyboard.addListener('keyboardWillHide', () => setOpen(false))
      return () => {
        a.then((h) => h.remove())
        b.then((h) => h.remove())
      }
    }
    const vv = window.visualViewport
    if (!vv) return
    const on = () => setOpen(window.innerHeight - vv.height > 150)
    vv.addEventListener('resize', on)
    return () => vv.removeEventListener('resize', on)
  }, [])
  return open
}

/** Lifecycle: refresh reminders (the "continue" text names the current book) when the app returns. */
function useLifecycle() {
  useEffect(() => {
    const refresh = () => {
      const d = getData()
      syncReminders(d.reminders, continueBook(d.books))
    }
    refresh()
    if (Capacitor.isNativePlatform()) {
      const sub = CapApp.addListener('appStateChange', ({ isActive }) => {
        window.dispatchEvent(new Event(isActive ? 'app-resume' : 'app-pause'))
        if (!isActive) refresh()
      })
      return () => {
        sub.then((h) => h.remove())
      }
    }
  }, [])
}

/** Small bar showing the running session anywhere in the app. */
function ActiveSessionBar() {
  const a = useActive()
  const { pathname } = useLocation()
  const now = useNow(1000, !!a)
  const nav = useNavigate()
  if (!a || pathname === '/session' || FULLSCREEN.some((r) => r.test(pathname))) return null
  const b = bookById(a.bookId)
  return (
    <button
      type="button"
      onClick={() => nav('/session')}
      className="anim-pop fixed inset-x-3 bottom-[calc(76px+var(--sab))] z-30 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-accent px-4 py-3 text-left text-accent-ink shadow-lg"
      aria-label="Open reading session"
    >
      <Timer size={20} className={cx(a.runningSince !== null && 'text-gold')} />
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{b?.title ?? 'Reading session'}</span>
      <span className="text-sm font-semibold tabular-nums">{a.runningSince === null ? 'Paused · ' : ''}{fmtClock(elapsedMs(a, now) / 1000)}</span>
    </button>
  )
}

function BottomNav({ hidden }: { hidden: boolean }) {
  const { pathname } = useLocation()
  if (hidden || FULLSCREEN.some((r) => r.test(pathname))) return null
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line/70 bg-bg/95 backdrop-blur" aria-label="Main navigation">
      <div className="mx-auto flex max-w-3xl">
        {TABS.map(({ to, label, icon: Icon, match }) => {
          const active = match(pathname)
          return (
            <Link
              key={to}
              to={to}
              replace={ROOTS.has(pathname)}
              aria-current={active ? 'page' : undefined}
              className={cx('flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 py-1 text-[0.6875rem] font-medium', active ? 'text-accent-strong' : 'text-muted')}
            >
              <span className={cx('flex h-8 w-16 items-center justify-center rounded-full transition', active && 'bg-accent-soft')}>
                <Icon size={20} strokeWidth={active ? 2.2 : 1.8} />
              </span>
              <span className="max-w-full truncate px-0.5">{label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

function Shell() {
  const prefs = usePrefs()
  useAppearance()
  useAndroidBack()
  useLifecycle()
  const kb = useKeyboardOpen()
  const storageError = useStorageError()
  const loc = useLocation()
  useEffect(() => {
    if (startupDropped > 0) toast(`${startupDropped} damaged record(s) could not be read and were skipped.`, 'error')
    const t = setTimeout(() => Object.values(loaders).forEach((l) => l().catch(() => {})), 1200)
    return () => clearTimeout(t)
  }, [])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [loc.pathname])
  return (
    <div className="px-safe min-h-full">
      {storageError && (
        <div role="alert" className="pt-safe fixed inset-x-0 top-0 z-40 bg-danger px-4 py-2 text-center text-sm text-white">
          Saving to device storage failed. Free up space, then export a backup in Settings.
        </div>
      )}
      <Suspense fallback={<div className="p-8 text-center text-muted">One moment…</div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/library" element={<Library />} />
          <Route path="/book/new" element={<L.BookForm />} />
          <Route path="/book/:id" element={<L.BookDetails />} />
          <Route path="/book/:id/edit" element={<L.BookForm />} />
          <Route path="/book/:id/review" element={<L.Review />} />
          <Route path="/goals" element={<L.Goals />} />
          <Route path="/insights" element={<L.Insights />} />
          <Route path="/calendar" element={<L.Calendar />} />
          <Route path="/sessions" element={<L.Sessions />} />
          <Route path="/session" element={<L.SessionRun />} />
          <Route path="/session/done/:id" element={<L.SessionDone />} />
          <Route path="/notes" element={<L.Notes />} />
          <Route path="/notes/new" element={<L.NoteEditor />} />
          <Route path="/notes/:id/edit" element={<L.NoteEditor />} />
          <Route path="/collections" element={<L.Collections />} />
          <Route path="/collections/:id" element={<L.Collection />} />
          <Route path="/wishlist" element={<L.Wishlist />} />
          <Route path="/more" element={<L.More />} />
          <Route path="/settings" element={<L.Settings />} />
          <Route path="/settings/privacy" element={<L.Privacy />} />
          <Route path="/settings/data" element={<L.Data />} />
          <Route path="/settings/reminders" element={<L.Reminders />} />
          <Route path="/settings/categories" element={<L.Categories />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <ActiveSessionBar />
      <BottomNav hidden={kb} />
      <ConfirmHost />
      <Toasts />
      {!prefs.onboarded && <Onboarding />}
    </div>
  )
}

export default function App() {
  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  )
}
