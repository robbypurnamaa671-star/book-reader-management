// Opening screen: the full-bleed artwork from index.html (#app-splash).
// Android 12+ only allows an icon on a plain colour in the system splash, so the artwork is shown here.
const MIN_VISIBLE_MS = 1500
const FADE_MS = 400

/** Fades the opening screen out once the artwork has been visible for a moment. A tap skips it. */
export async function dismissSplash(): Promise<void> {
  const splash = document.getElementById('app-splash')
  if (!splash) return
  const leave = () => {
    splash.classList.add('leaving')
    setTimeout(() => splash.remove(), FADE_MS)
  }
  splash.addEventListener('click', leave, { once: true })
  await splash.querySelector('img')?.decode().catch(() => undefined)
  setTimeout(leave, MIN_VISIBLE_MS)
}
