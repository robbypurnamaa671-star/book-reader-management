import { useSyncExternalStore } from 'react'

export interface Toast {
  id: number
  text: string
  tone: 'ok' | 'error'
  action?: { label: string; run: () => void }
}

let toasts: Toast[] = []
const ls = new Set<() => void>()
let n = 0

export function toast(text: string, tone: Toast['tone'] = 'ok', action?: Toast['action']) {
  const t = { id: ++n, text, tone, action }
  toasts = [...toasts.slice(-1), t]
  ls.forEach((l) => l())
  setTimeout(() => dismiss(t.id), action ? 4500 : 2400)
}

export function dismiss(id: number) {
  toasts = toasts.filter((t) => t.id !== id)
  ls.forEach((l) => l())
}

export function useToasts() {
  return useSyncExternalStore(
    (l) => {
      ls.add(l)
      return () => ls.delete(l)
    },
    () => toasts,
  )
}
