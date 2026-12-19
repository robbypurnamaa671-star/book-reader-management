// End-to-end smoke test in a phone-sized Chrome window.
// Usage: npm run build && npx vite preview --port 4173 &
//        node scripts/smoke-test.mjs [url] [screenshotDir] [coverImage.png]
import { chromium } from 'playwright-core'
import fs from 'node:fs'

const URL = process.argv[2] ?? 'http://localhost:4173/'
const SHOTS = process.argv[3] ?? ''
const COVER = process.argv[4] ?? ''
const CHROME = process.env.CHROME ?? '/usr/bin/google-chrome'
const results = []
const errors = []
const ok = (name, cond, extra = '') => {
  results.push({ name, pass: !!cond })
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`)
}

const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] })
const ctx = await browser.newContext({ viewport: { width: 393, height: 851 }, deviceScaleFactor: 2.75, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'en-GB', colorScheme: 'light' })
const page = await ctx.newPage()
await page.clock.install({ time: new Date(2026, 11, 16, 19, 30) })
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
page.on('pageerror', (e) => errors.push(e.message))
page.setDefaultTimeout(8000)
const external = []
ctx.on('request', (r) => !r.url().startsWith(new globalThis.URL(URL).origin) && !r.url().startsWith('data:') && !r.url().startsWith('blob:') && external.push(r.url()))
process.on('uncaughtException', async (e) => {
  console.error('ERROR', e.message)
  await page.screenshot({ path: '/tmp/smoke-fail.png' }).catch(() => {})
  console.error('URL', page.url())
  process.exit(2)
})

const shot = async (name) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.locator('.pointer-events-auto.anim-pop').first().waitFor({ state: 'detached', timeout: 5000 }).catch(() => {})
  await page.waitForTimeout(450)
  await page.screenshot({ path: `${SHOTS}/${name}.png` })
}
const STORES = ['books', 'progress', 'sessions', 'goals', 'notes', 'collections', 'reviews', 'wishlist', 'reminders', 'categories', 'covers']
const data = async () => {
  await page.waitForTimeout(300)
  return page.evaluate(
    (names) =>
      new Promise((res) => {
        const r = indexedDB.open('book-reader-management')
        r.onsuccess = () => {
          const db = r.result
          const tx = db.transaction(names)
          const out = {}
          let n = 0
          for (const s of names) {
            const g = tx.objectStore(s).getAll()
            g.onsuccess = () => {
              out[s] = g.result
              if (++n === names.length) {
                db.close()
                res(out)
              }
            }
          }
        }
      }),
    STORES,
  )
}
const go = async (hash) => {
  await page.evaluate((h) => (location.hash = h), hash)
  await page.waitForTimeout(400)
}
const btn = (name) => page.getByRole('button', { name, exact: true }).first()
const text = (t) => page.getByText(t, { exact: false }).first()
const seen = (t, timeout = 3000) => text(t).waitFor({ state: 'visible', timeout }).then(() => true, () => false)
const confirm = async (label) => {
  await page.getByRole('alertdialog').getByRole('button', { name: label, exact: true }).click()
  await page.waitForTimeout(300)
}
const dialog = () => page.getByRole('dialog').last()
const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

// ---------- onboarding ----------
await page.goto(URL)
await page.waitForLoadState('networkidle')
ok('onboarding 1', await seen('Your Reading Journey Starts Here'))
await shot('01-onboarding')
await btn('Continue').click()
ok('onboarding 2', await seen('Keep Every Reading Moment Organized'))
await btn('Continue').click()
ok('onboarding 3', await seen('Build Your Personal Bookshelf'))
await shot('02-onboarding-3')
await btn('Start reading').click()
ok('home: greeting', await seen('Good evening, Reader.'))
ok('home: empty bookshelf', await seen('Your bookshelf is waiting.'))
await shot('03-home-empty')

// ---------- add a book ----------
await btn('Add a book').click()
ok('form: opened', await seen('Add a book'))
await page.getByLabel('Title *').fill('Atomic Habits')
await page.getByLabel('Author').fill('James Clear')
await btn('Currently Reading').click()
await page.getByLabel('Total pages').fill('320')
await page.getByLabel('Current page').fill('145')
await page.locator('select').first().selectOption('Personal Development')
if (COVER) await page.locator('input[type=file]').setInputFiles(COVER)
await page.waitForTimeout(500)
ok('form: cover preview', !COVER || (await page.getByAltText('Selected cover').count()) === 1)
await shot('04-add-book')
await btn('Add to bookshelf').click()
ok('details: progress 45%', await seen('45%'))
ok('details: remaining pages', await seen('175 pages remaining'))
let d = await data()
ok('db: book stored', d.books.length === 1 && d.books[0].currentPage === 145 && d.books[0].status === 'reading')
ok('db: cover stored as Blob', !COVER || (d.covers.length === 1 && d.books[0].coverId === d.covers[0].id))
ok('db: no base64 in localStorage', !(await page.evaluate(() => Object.values(localStorage).join('').includes('base64'))))

// ---------- progress ----------
await btn('Update progress').click()
await page.locator('#pos').fill('163')
ok('progress sheet: live percentage', await seen('50% complete'))
await shot('05-update-progress')
await btn('Save progress').click()
ok('progress: saved', await seen('Page 163 of 320'))
await btn('Update progress').click()
await page.locator('#pos').fill('400')
await btn('Save progress').click()
ok('progress: rejects page past the end', await seen('This book has 320 pages.'))
await page.keyboard.press('Escape')
await dialog().getByRole('button', { name: 'Close' }).click()

// ---------- reading session ----------
await btn('Start session').click()
ok('session: running', await seen('Reading…'))
await page.clock.fastForward(25 * 60 * 1000)
await page.waitForTimeout(1200)
ok('session: timer shows 25 min', await seen('25:0'))
await shot('06-session-running')
await btn('Pause').click()
await page.clock.fastForward(10 * 60 * 1000)
await page.waitForTimeout(1100)
ok('session: paused time not counted', (await page.getByRole('timer').textContent()).startsWith('25:0'))
// Minimise: the bar shows the session elsewhere; a second session cannot start.
await btn('Minimise (the session keeps running)').click()
ok('session: active bar', (await page.getByRole('button', { name: 'Open reading session' }).count()) === 1)
ok('session: cannot start a duplicate', await page.getByRole('button', { name: 'Open session' }).first().isVisible())
await page.getByRole('button', { name: 'Open reading session' }).click()
await btn('Finish session').click()
await page.locator('input[inputmode=numeric]').last().fill('181')
await page.getByLabel('Session note (optional)').fill('The chapter about habit stacking.')
ok('session: pages this session', await seen('18 pages this session'))
await shot('07-session-finish')
await page.getByRole('button', { name: /Save session/ }).click()
ok('session: summary', await seen('Session saved'))
ok('session: 18 pages read', (await page.locator('dd').nth(1).textContent()) === '18')
ok('session: duration 25 min', (await page.locator('dd').first().textContent()) === '25 min')
await shot('08-session-done')
d = await data()
ok('db: session stored', d.sessions.length === 1 && d.sessions[0].durationSec >= 1500 && d.sessions[0].durationSec < 1530 && d.sessions[0].pagesRead === 18, `${d.sessions[0]?.durationSec}s`)
ok('db: progress linked to session', d.progress.some((p) => p.sessionId === d.sessions[0].id && p.from === 163 && p.to === 181))
ok('db: active session cleared', (await page.evaluate(() => localStorage.getItem('brm:active-session'))) === null)

// ---------- note ----------
await btn('Add a note from this session').click()
await page.getByLabel('Title (optional)').fill('Small Improvements')
await page.getByRole('textbox', { name: 'Note', exact: true }).fill('Small improvements repeated consistently can lead to meaningful long-term results.')
await page.getByLabel('Page').fill('45')
await page.getByLabel('Tags').fill('habits, growth')
await shot('09-note-editor')
await btn('Save').click()
d = await data()
ok('note: stored with book, page and tags', d.notes.length === 1 && d.notes[0].bookId === d.books[0].id && d.notes[0].page === 45 && d.notes[0].tags.join() === 'habits,growth')

// ---------- import a backup with more history ----------
const seedCovers = await page.evaluate(() => {
  const make = (bg, fg, shape) => {
    const c = document.createElement('canvas')
    c.width = 300
    c.height = 450
    const g = c.getContext('2d')
    g.fillStyle = bg
    g.fillRect(0, 0, 300, 450)
    g.fillStyle = fg
    g.strokeStyle = fg
    g.lineWidth = 6
    if (shape === 0) for (let i = 0; i < 6; i++) g.fillRect(40, 70 + i * 40, 220 - i * 30, 14)
    if (shape === 1) { g.beginPath(); g.arc(150, 190, 90, 0, Math.PI * 2); g.fill() }
    if (shape === 2) { g.beginPath(); g.moveTo(40, 320); g.lineTo(150, 90); g.lineTo(260, 320); g.closePath(); g.stroke() }
    if (shape === 3) for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(150, 200, 20 + i * 22, Math.PI, 0); g.stroke() }
    g.fillRect(60, 380, 180, 5)
    return c.toDataURL('image/jpeg', 0.85)
  }
  return [make('#1f3a5f', '#e8c170', 1), make('#7a2e2e', '#f0e6d2', 0), make('#e6dccb', '#2d4a3e', 2), make('#2f2f35', '#c5a46d', 3), make('#4f6b55', '#f5f1e8', 1)]
})
const ts = (dd, h = 20) => new Date(2026, 11, 16 - dd, h, 0).toISOString()
const day = (dd) => { const x = new Date(2026, 11, 16 - dd); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
const bk = (id, title, author, extra) => ({ id, createdAt: ts(200), updatedAt: ts(1), title, author, coverId: '', category: 'Fiction', pages: 300, publisher: '', year: null, isbn: '', format: 'physical', status: 'want', rating: 0, description: '', notes: '', favorite: false, currentPage: 0, durationMin: null, currentMin: 0, progressMode: 'pages', startedAt: '', finishedAt: '', lastActivityAt: '', ...extra })
const books = [
  bk('s1', 'The Silent Orchard', 'Mara Ellison', { coverId: 'c1', status: 'completed', pages: 280, currentPage: 280, rating: 5, favorite: true, finishedAt: ts(40), startedAt: ts(70), description: 'A quiet novel about a family and the trees they planted.' }),
  bk('s2', 'Letters from the Coast', 'Ines Varga', { coverId: 'c2', status: 'completed', pages: 214, currentPage: 214, rating: 4, finishedAt: ts(95), startedAt: ts(120) }),
  bk('s3', 'Thinking in Seasons', 'R. A. Okafor', { coverId: 'c3', category: 'Philosophy', status: 'reading', pages: 360, currentPage: 212, startedAt: ts(20), lastActivityAt: ts(2) }),
  bk('s4', 'A Short History of Paper', 'Lena Ford', { coverId: 'c4', category: 'History', status: 'want', pages: 410 }),
  bk('s5', 'The Patient Investor', 'Daniel Moreau', { coverId: 'c5', category: 'Business & Finance', status: 'completed', pages: 256, currentPage: 256, rating: 4, finishedAt: ts(12), startedAt: ts(30) }),
  bk('s6', 'Dune', 'Frank Herbert', { category: 'Fiction', format: 'epub', status: 'onhold', pages: 612, currentPage: 230, startedAt: ts(150) }),
  bk('s7', 'Meditations', 'Marcus Aurelius', { category: 'Philosophy', format: 'audiobook', progressMode: 'time', pages: null, durationMin: 420, currentMin: 130, status: 'reading', startedAt: ts(9), lastActivityAt: ts(3) }),
  bk('s8', 'Sapiens', 'Yuval Noah Harari', { category: 'History', format: 'pdf', status: 'want', pages: 443 }),
]
const progress = []
const sessions = []
let n = 0
for (let i = 120; i >= 1; i -= 3) {
  const bookId = i > 70 ? 's2' : i > 35 ? 's1' : i > 12 ? 's5' : 's3'
  const pages = 8 + ((i * 7) % 25)
  const sid = 'sx' + n
  sessions.push({ id: sid, createdAt: ts(i), updatedAt: ts(i), bookId, startedAt: ts(i), endedAt: ts(i, 21), date: day(i), durationSec: (15 + ((i * 11) % 40)) * 60, startPage: 10 * n, endPage: 10 * n + pages, pagesRead: pages, note: i % 9 === 0 ? 'Read by the window with tea.' : '' })
  progress.push({ id: 'px' + n, createdAt: ts(i), updatedAt: ts(i), bookId, unit: 'page', from: 10 * n, to: 10 * n + pages, date: day(i), sessionId: sid })
  n++
}
const backup = {
  app: 'book-reader-management', backupVersion: 1, exportedAt: new Date(2026, 11, 15).toISOString(),
  data: {
    books, progress, sessions,
    goals: [
      { id: 'g1', createdAt: ts(300), updatedAt: ts(300), title: '', metric: 'books', period: 'year', target: 12, startDate: '', endDate: '', unitLabel: '', manualProgress: 0, paused: false },
      { id: 'g2', createdAt: ts(30), updatedAt: ts(30), title: '', metric: 'minutes', period: 'day', target: 30, startDate: '', endDate: '', unitLabel: '', manualProgress: 0, paused: false },
    ],
    notes: [
      { id: 'n1', createdAt: ts(45), updatedAt: ts(45), bookId: 's1', type: 'quote', title: 'Roots', content: 'What we plant for others outlives what we keep for ourselves.', page: 112, tags: ['family'], favorite: true },
      { id: 'n2', createdAt: ts(14), updatedAt: ts(14), bookId: 's5', type: 'note', title: 'Time in the market', content: 'Consistency beats cleverness. Automate the boring parts and leave them alone.', page: 58, tags: ['money', 'habits'], favorite: false },
    ],
    collections: [], reviews: [{ id: 'r1', createdAt: ts(39), updatedAt: ts(39), bookId: 's1', liked: 'The calm pace and the orchard itself.', learned: 'Patience is a kind of love.', recommend: 'yes', review: 'A gentle book I will reread in autumn.' }],
    wishlist: [
      { id: 'w1', createdAt: ts(5), updatedAt: ts(5), title: 'The Quiet Hours', author: 'Sana Iqbal', source: 'My sister', reason: 'She said it changed how she plans her mornings.', priority: 'high', bookId: '' },
      { id: 'w2', createdAt: ts(8), updatedAt: ts(8), title: 'Maps of Small Towns', author: '', source: 'Bookshop window', reason: '', priority: 'low', bookId: '' },
    ],
    reminders: [], categories: [],
  },
  preferences: {},
  covers: Object.fromEntries(seedCovers.map((u, i) => ['c' + (i + 1), u])),
}
fs.writeFileSync('/tmp/brm-seed.json', JSON.stringify(backup))
fs.writeFileSync('/tmp/bad.json', '{"app":"something-else"}')
await go('/settings/data')
await page.locator('input[type=file]').setInputFiles('/tmp/bad.json')
ok('import: rejects other files', await seen('not a Book Reader Management backup'))
await page.locator('input[type=file]').setInputFiles('/tmp/brm-seed.json')
ok('import: validation summary', await seen('Backup checked'))
await shot('10-import-check')
await btn('Merge with my data').click()
await page.waitForTimeout(600)
d = await data()
ok('import: merged', d.books.length === 9 && d.notes.length === 3 && d.sessions.length === 41 && d.covers.length === (COVER ? 6 : 5))

// ---------- home with history ----------
await go('/')
ok('home: continue reading', await seen('Continue reading'))
await shot('11-home')
await page.mouse.wheel(0, 700)
await page.waitForTimeout(300)
await shot('12-home-scrolled')

// ---------- library ----------
await page.getByRole('link', { name: 'Library' }).click()
ok('library: 9 books', await seen('9 books'))
await shot('13-library-grid')
await page.getByLabel('Search books by title or author').fill('herbert')
ok('library: search by author', (await page.locator('main button[aria-label*="Dune"]').count()) === 1 && (await seen('1 of 9 shown')))
await page.getByLabel('Search books by title or author').fill('')
await page.getByRole('button', { name: /^Completed/ }).click()
ok('library: status filter', await seen('3 of 9 shown'))
await page.getByRole('button', { name: /^All$/ }).click()
await page.getByRole('button', { name: 'Show as list' }).click()
await shot('14-library-list')
await page.getByRole('button', { name: /^Filter and sort/ }).click()
await dialog().getByRole('button', { name: 'Audiobook' }).click()
await dialog().locator('select').selectOption('title')
await shot('15-library-filter')
await dialog().getByRole('button', { name: /^Show 1 book/ }).click()
ok('library: format filter', await seen('Meditations'))
await page.getByRole('button', { name: /^Filter and sort/ }).click()
await dialog().getByRole('button', { name: 'Reset' }).click()
await dialog().getByRole('button', { name: /^Show 9 books/ }).click()
await page.getByRole('button', { name: 'Show as grid' }).click()

// ---------- book details & audiobook ----------
await page.locator('main button[aria-label^="The Silent Orchard"]').click()
ok('details: completed book', await seen('My review'))
await shot('16-book-details')
await page.mouse.wheel(0, 900)
await page.waitForTimeout(300)
await shot('17-book-details-history')
await go('/library')
await page.locator('main button[aria-label^="Meditations"]').click()
ok('audiobook: time progress', await seen('2 h 10 min of 7 h 0 min'))
await btn('Update progress').click()
ok('audiobook: minutes sheet', await seen('Listening position (minutes)'))
await dialog().getByRole('button', { name: 'Close' }).click()

// ---------- collections (no duplicates) ----------
await go('/collections')
ok('collections: defaults seeded', await seen('Recommended by Others'))
await shot('18-collections')
await text('Fiction').click()
await btn('Add books').click()
await dialog().getByRole('checkbox', { name: /The Silent Orchard/ }).click()
await dialog().getByRole('checkbox', { name: /Dune/ }).click()
await dialog().getByRole('button', { name: /^Add 2 books/ }).click()
await page.waitForTimeout(300)
await go('/collections')
await text('Philosophy').click()
await btn('Add books').click()
await dialog().getByRole('checkbox', { name: /The Silent Orchard/ }).click()
await dialog().getByRole('button', { name: /^Add 1 book/ }).click()
d = await data()
ok('collections: book in two collections, still one record', d.books.filter((b) => b.title === 'The Silent Orchard').length === 1 && d.collections.filter((c) => c.bookIds.includes('s1')).length === 2)
await shot('19-collection')

// ---------- goals ----------
await page.getByRole('link', { name: 'Goals' }).click()
ok('goals: books this year', await seen('Read 12 books this year'))
ok('goals: real progress', await seen('3 / 12'))
await btn('Add a goal').click()
await dialog().getByRole('button', { name: '20 pages every day' }).click()
await dialog().getByRole('button', { name: 'Create goal' }).click()
ok('goals: created', await seen('Read 20 pages every day'))
await shot('20-goals')

// ---------- insights & calendar ----------
await page.getByRole('link', { name: 'Insights' }).click()
ok('insights: totals', await seen('Pages read'))
await shot('21-insights')
await page.mouse.wheel(0, 900)
await page.waitForTimeout(300)
await shot('22-insights-charts')
await page.getByRole('button', { name: 'Table' }).first().click()
ok('insights: table view', (await page.locator('table').count()) === 1)
await go('/calendar')
await page.getByRole('button', { name: /^14 December 2026/ }).click().catch(() => {})
await shot('23-calendar')

// ---------- notes, sessions, wishlist ----------
await go('/notes')
await page.getByLabel('Search notes').fill('consistency')
ok('notes: search', (await page.locator('mark').count()) >= 1)
await page.getByLabel('Search notes').fill('')
await shot('24-notes')
await go('/sessions')
await shot('25-sessions')
await go('/wishlist')
await shot('26-wishlist')
await btn('Add to library').click()
d = await data()
ok('wishlist: moved to library as Want to Read', d.books.some((b) => b.title === 'The Quiet Hours' && b.status === 'want'))

// ---------- settings, dark mode ----------
await go('/settings')
await page.getByLabel('Your name').fill('Maya')
await page.getByRole('radio', { name: 'Dark' }).click()
await shot('27-settings-dark')
await go('/')
ok('home: name in greeting', await seen('Good evening, Maya.'))
await shot('28-home-dark')
await go('/library')
await shot('29-library-dark')
await go('/book/s3')
await shot('30-details-dark')
await go('/insights')
await shot('31-insights-dark')
await go('/settings')
await page.getByRole('radio', { name: 'Light' }).click()
await go('/settings/privacy')
await shot('32-privacy')
await go('/settings/reminders')
ok('reminders: optional, off by default', await seen('No reminders'))
await go('/more')
await shot('33-more')

// ---------- export ----------
await go('/settings/data')
const [dl] = await Promise.all([page.waitForEvent('download'), btn('Export all data (JSON)').click()])
const exported = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'))
ok('export: JSON has everything', exported.app === 'book-reader-management' && exported.data.books.length === 10 && Object.keys(exported.covers).length === (COVER ? 6 : 5) && exported.data.notes.length === 3)
const [csv] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /^Library \(/ }).click()])
const csvText = fs.readFileSync(await csv.path(), 'utf8')
ok('export: CSV book list', csvText.includes('Title,Author') && csvText.includes('Atomic Habits,James Clear'))
await shot('34-backup')

// ---------- persistence ----------
await page.reload()
await page.waitForLoadState('networkidle')
d = await data()
ok('persist: data after reload', d.books.length === 10 && d.sessions.length === 41)
await go('/')
ok('persist: name after reload', await seen('Good evening, Maya.'))

// ---------- delete a book ----------
await go('/book/s6')
await page.getByRole('button', { name: 'More actions' }).click()
await btn('Delete book').click()
await confirm('Delete')
d = await data()
ok('delete: book removed', !d.books.some((b) => b.id === 's6'))
ok('delete: removed from collections', !d.collections.some((c) => c.bookIds.includes('s6')))

// ---------- small screens ----------
for (const w of [320, 412, 768]) {
  await page.setViewportSize({ width: w, height: 760 })
  let worst = 0
  for (const h of ['/', '/library', '/goals', '/insights', '/book/s3', '/sessions', '/notes', '/collections', '/calendar', '/settings', '/wishlist', '/settings/data']) {
    await go(h)
    const o = await overflow()
    if (o > 0) console.log('  overflow', w, h, o)
    worst = Math.max(worst, o)
  }
  ok(`layout: no horizontal overflow at ${w}px`, worst <= 0, `overflow ${worst}`)
}

ok('no external requests', external.length === 0, external.slice(0, 3).join(', '))
ok('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '))
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
await browser.close()
process.exit(failed.length ? 1 : 0)
