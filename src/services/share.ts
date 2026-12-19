// Sharing and file export that work both in the Android app (Capacitor) and in a browser.
import { Capacitor } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

export async function shareText(title: string, text: string): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Share.share({ title, text, dialogTitle: title })
      return 'shared'
    }
    if (navigator.share) {
      await navigator.share({ title, text })
      return 'shared'
    }
  } catch (e) {
    if ((e as Error)?.message?.toLowerCase().includes('cancel')) return 'failed'
  }
  try {
    await navigator.clipboard.writeText(text)
    return 'copied'
  } catch {
    return 'failed'
  }
}

/** Write a text file and hand it to the user: share sheet on Android, download in a browser. */
export async function exportFile(filename: string, contents: string, mime = 'application/json'): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    // Keep a copy in the app's Documents folder, then offer the share sheet (Drive, Files, email…).
    let savedTo = ''
    try {
      await Filesystem.writeFile({ path: filename, data: contents, directory: Directory.Documents, encoding: Encoding.UTF8, recursive: true })
      savedTo = `Documents/${filename}`
    } catch { /* some devices block Documents; the share sheet still works */ }
    const cached = await Filesystem.writeFile({ path: filename, data: contents, directory: Directory.Cache, encoding: Encoding.UTF8 })
    try {
      await Share.share({ title: filename, url: cached.uri, dialogTitle: 'Save or send file' })
    } catch { /* user closed the sheet */ }
    return savedTo ? `Saved to ${savedTo}` : 'File ready'
  }
  const blob = new Blob([contents], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'File downloaded'
}

export function readFileText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(new Error('The file could not be read'))
    r.readAsText(file)
  })
}
