// Local reading reminders. Nothing is scheduled until the user creates a reminder
// and grants notification permission. Notifications are shown by Android itself;
// nothing is sent over a network.
import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import type { Book, ReadingReminder } from '../types/models'
import { REMINDER_DEFAULT_MESSAGE, REMINDER_LABEL } from '../utils/labels'

const native = () => Capacitor.isNativePlatform()
export const notificationsSupported = native

/** Notification ids 5000–5999 belong to reminders: one id per reminder per weekday. */
const BASE = 5000

export async function permissionState(): Promise<'granted' | 'denied' | 'prompt' | 'unsupported'> {
  if (!native()) return 'unsupported'
  try {
    const p = await LocalNotifications.checkPermissions()
    return p.display === 'granted' ? 'granted' : p.display === 'denied' ? 'denied' : 'prompt'
  } catch {
    return 'unsupported'
  }
}

export async function ensurePermission(): Promise<boolean> {
  if (!native()) return false
  try {
    let p = await LocalNotifications.checkPermissions()
    if (p.display !== 'granted') p = await LocalNotifications.requestPermissions()
    return p.display === 'granted'
  } catch {
    return false
  }
}

export function reminderBody(r: ReadingReminder, current: Book | null): string {
  if (r.message.trim()) return r.message.trim()
  if (r.kind === 'continue' && current) return `Pick up "${current.title}" where you left off.`
  return REMINDER_DEFAULT_MESSAGE[r.kind]
}

/** Cancel every reminder notification, then schedule the enabled ones again. */
export async function syncReminders(reminders: ReadingReminder[], current: Book | null) {
  if (!native()) return
  try {
    const pending = await LocalNotifications.getPending()
    const ours = pending.notifications.filter((n) => n.id >= BASE && n.id < BASE + 1000)
    if (ours.length) await LocalNotifications.cancel({ notifications: ours.map((n) => ({ id: n.id })) })
    const enabled = reminders.filter((r) => r.enabled)
    if (!enabled.length) return
    if ((await LocalNotifications.checkPermissions()).display !== 'granted') return
    const list = enabled.slice(0, 100).flatMap((r, i) => {
      const [hour, minute] = r.time.split(':').map(Number)
      return r.days.map((d) => ({
        id: BASE + i * 7 + d,
        title: REMINDER_LABEL[r.kind],
        body: reminderBody(r, current),
        // Capacitor weekday: 1 = Sunday … 7 = Saturday
        schedule: { on: { weekday: d + 1, hour, minute }, allowWhileIdle: true },
      }))
    })
    await LocalNotifications.schedule({ notifications: list })
  } catch { /* reminders are optional */ }
}
