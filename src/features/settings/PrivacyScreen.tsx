import { CloudOff, Database, FileDown, Image, ShieldCheck, Trash2, UserX } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card, Page } from '../../components/ui'

function Item({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 py-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-strong">{icon}</span>
      <div>
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-0.5 text-sm leading-relaxed text-muted">{children}</p>
      </div>
    </div>
  )
}

export default function PrivacyScreen() {
  return (
    <Page title="Privacy" back>
      <div className="mb-5 flex flex-col items-center text-center">
        <ShieldCheck size={40} strokeWidth={1.4} className="text-gold" />
        <h2 className="serif mt-2 text-2xl font-semibold">Your reading life is yours</h2>
        <p className="mt-1 text-sm text-muted">Book Reader Management works entirely on this device.</p>
      </div>
      <Card className="!py-1">
        <div className="divide-y divide-line/60">
          <Item icon={<Database size={20} />} title="Stored only on this device">Books, covers, notes, reading sessions, goals, reviews and reminders are saved in the app's private storage on your phone (IndexedDB). Light settings such as theme are kept in local storage.</Item>
          <Item icon={<CloudOff size={20} />} title="No internet, no cloud">The app has no server, no cloud database and no account. The Android app does not even request internet access. Nothing is uploaded or synced.</Item>
          <Item icon={<UserX size={20} />} title="No tracking or ads">There are no analytics, advertising, crash reporters or third-party services. Your reading habits are never shared.</Item>
          <Item icon={<Image size={20} />} title="Cover images">Covers you choose are resized and copied into the app's storage. The original photo in your gallery is not changed.</Item>
          <Item icon={<FileDown size={20} />} title="Backups you control">Exports (JSON or CSV) are created only when you ask. They are plain, readable files: keep them somewhere safe. Android cloud backup is turned off for this app, so a backup file is the way to move your data to a new phone.</Item>
          <Item icon={<Trash2 size={20} />} title="Deleting data">Deleting a book removes its notes, sessions and history. "Erase all data" in Settings removes everything. Uninstalling the app also deletes all of its data.</Item>
        </div>
      </Card>
      <p className="mt-4 text-center text-xs text-muted">Notifications are optional, local, and shown only after you create a reminder and allow them.</p>
    </Page>
  )
}
