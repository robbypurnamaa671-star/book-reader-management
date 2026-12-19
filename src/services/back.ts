// Android back-button routing. Open sheets and dialogs register a handler; the
// newest handler runs first. With nothing open, the app navigates back, and on a
// top-level screen it exits.
import { useEffect, useRef } from 'react'

const stack: { id: number; fn: () => void }[] = []
let seq = 0

export function popBackHandler(): boolean {
  const top = stack[stack.length - 1]
  if (!top) return false
  top.fn()
  return true
}

export function useBackHandler(active: boolean, fn: () => void) {
  const ref = useRef(fn)
  useEffect(() => {
    ref.current = fn
  })
  useEffect(() => {
    if (!active) return
    const id = ++seq
    stack.push({ id, fn: () => ref.current() })
    return () => {
      const i = stack.findIndex((h) => h.id === id)
      if (i !== -1) stack.splice(i, 1)
    }
  }, [active])
}
