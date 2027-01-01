# Book Reader Management

A minimalist personal reading companion for Android. Organise physical books and ebooks, know exactly where you stopped, time your reading sessions, keep notes and quotes, set gentle goals, and look back at your reading life.

> Read more. Remember more. Enjoy every page.

This is not an ebook reader or a store. It is an offline-first app (React + Capacitor) with no account, no backend, no cloud, no paid or AI APIs, no ads, no analytics and no subscriptions. Everything stays on the device unless you export it yourself. The Android build does not request the INTERNET permission.

## Stack

- React 19 + TypeScript, Vite 8, Tailwind CSS 4
- react-router (HashRouter, so routes work from Capacitor's local server), lucide-react line icons
- Fonts bundled locally via Fontsource (SIL Open Font License): Source Serif 4 for titles and editorial text, Inter for the interface
- Capacitor 8: `@capacitor/app` (Android back button, lifecycle), `@capacitor/splash-screen`, `@capacitor/keyboard`, `@capacitor/local-notifications` (only after you create a reminder), `@capacitor/filesystem` + `@capacitor/share` (exports), and the core `SystemBars` API (status and navigation bar styling, safe areas)
- IndexedDB for all records and cover image Blobs; localStorage only for light preferences and the running session

Capacitor 8 is used on purpose: it is the stable line the other apps in this project use, and all its plugins are on matching versions.

## Requirements

- Node.js 22 or newer and npm
- Android Studio (recent stable) with Android SDK 36 and JDK 21 (bundled with Android Studio)
- minSdk 24 (Android 7.0), target and compile SDK 36

## Install and develop

```bash
npm install
npm run dev            # browser preview at http://localhost:5173
npm test               # 24 unit tests (Vitest)
npm run lint           # oxlint
npm run build          # type-check + production web build into dist/
```

## Build for Android

```bash
npm install
npm run android:sync   # = npm run build && npx cap sync android
npm run android:open   # = npx cap open android  (opens Android Studio)
```

In Android Studio, wait for Gradle sync to finish, then:

- **Run on a phone or emulator:** press **Run ▶**.
- **Debug APK:** **Build > Build App Bundle(s) / APK(s) > Build APK(s)**. Output: `android/app/build/outputs/apk/debug/app-debug.apk`.
- **Release AAB (Google Play) or release APK:** **Build > Generate Signed App Bundle / APK…**, choose *Android App Bundle* (or *APK*), create or pick your upload keystore, choose `release`. Output: `android/app/build/outputs/bundle/release/app-release.aab` (or `apk/release/app-release.apk`).

From a terminal instead (needs `ANDROID_HOME` pointing at your SDK):

```bash
npm run android:sync
cd android
./gradlew assembleDebug      # debug APK
./gradlew bundleRelease      # release AAB (configure signing first)
./gradlew assembleRelease    # release APK (configure signing first)
```

On Windows use `gradlew.bat`. Run `npm run android:sync` again after every change to the web code.

Application ID: `com.bookreadermanagement.app`. App name: *Book Reader Management*. To ship an update, raise `versionCode` and `versionName` in `android/app/build.gradle`.

Icon and splash sources are the PNGs in `resources/` (the previous SVGs are kept in `resources/old/`). After replacing them, run `npx @capacitor/assets generate --android`. The full-screen opening artwork is `public/splash.webp`, shown by `index.html` and faded out by `src/splash.ts` (Android 12+ only allows an icon in the system splash). The reminder notification uses the vector `android/app/src/main/res/drawable/ic_stat_book.xml`.

## Tests

```bash
npm test
```

24 Vitest tests cover progress maths (the spec's 145/320 = 45 %, 175 left), audiobook time progress, the wall-clock session timer and pausing, goal windows and progress (books per year, pages per day, minutes per week, custom), statistics, library search/filter/sort, CSV quoting, and the database: create/edit/delete with persistence across restarts, cover Blobs stored in IndexedDB (never base64 in localStorage), cascade delete of notes/sessions/progress, progress history and confirmed completion, duplicate-session prevention and a session surviving an app restart while paused, collections never duplicating book records, note validation, full backup round trip including covers, rejection of foreign or newer backups, relationship repair on import, and the v1 → v2 schema migration.

```bash
npm run build && npx vite preview --port 4173 &
node scripts/smoke-test.mjs http://localhost:4173/ ./screenshots path/to/a-cover.png
```

The end-to-end script runs 61 checks in a phone-sized Chrome window with a controllable clock: onboarding, empty states, adding a book with a cover, progress updates and validation, a 25-minute session with a paused stretch that is not counted, the minimised-session bar and duplicate prevention, the session summary, notes, rejecting a foreign backup, merging a backup, library search/status/format filters and views, audiobook progress, collections without duplicates, goals with real progress, insights and the table view, calendar, notes search, wishlist to library, dark theme, JSON and CSV export, persistence after reload, delete, no horizontal overflow at 320/412/768 px, no requests to other hosts and no console errors.

## Features

Bottom navigation: **Home, Library, Goals, Insights**. Sessions, Notes, Collections, Calendar, the wishlist, reminders and Settings are one tap away from Home (quick actions, the More grid and the settings button).

- **Onboarding:** three short screens with Skip. No registration.
- **Home (My Reading Space):** time-based greeting with your name, a daily line, a prominent **Continue reading** card (cover, progress, Update progress, Start/Open session), other books in progress, quick actions (add book, add note, sessions, insights), today's pages and minutes with a 7-day strip, library counts (books, reading, completed, to read) that open the filtered shelf, your first active goal, and recently updated books. Empty state: "Your bookshelf is waiting. Add your first book to get started."
- **Library (My Bookshelf):** grid or list, search by title, author or ISBN, filter by status (chips with counts), category, format and favorites, sort by recently added, recently updated, title, author or progress. Covers are the centrepiece; books without a cover get a typographic cover generated from the title.
- **Add / edit book:** only the title is required. Cover from the gallery or files (downscaled on the device and stored as a Blob), author (with suggestions), format (Physical, PDF, EPUB, Audiobook, Other), status (Want to Read, Currently Reading, Completed, On Hold, Abandoned), total pages and current page, audiobook length with optional time-based tracking, category (built-in list plus your own, created inline or in Settings), collections, favorite, rating, and under "More details": publisher, year, ISBN, description, personal notes. Unsaved changes are protected on Back.
- **Book details:** large cover, status/format/category, rating, progress card with percentage and remaining pages or time, quick actions (Update Progress, Start Reading Session, Add note, Add quote, Mark as completed, Edit, Collections, Favorite), per-book totals (sessions, time, pages logged), private review, notes and highlights, description and personal notes, details, collections, and full reading history (sessions and progress updates; progress entries can be deleted).
- **Reading progress:** a quick sheet with − / +, +1/+5/+10/+20, a slider and direct entry; live percentage and remaining pages; validation against the page count; reaching the last page asks before marking the book completed. Audiobooks can track minutes instead of pages. Books without a page count or length use status-only tracking (mark reading / completed). Every change is stored in the progress history, which is the single source for "pages read".
- **Reading sessions:** pick a book, start, pause, resume, minimise (a bar shows the running session everywhere), finish with the ending page and an optional note, or discard. The timer is stored as wall-clock timestamps, so it stays exact in the background, with the screen locked, or after the app is closed and reopened. Only one session can run at a time, and a double tap on Save cannot create two records. Summary screen (book, duration, pages read, new progress), session history grouped by day with today/week/average totals, session details with an editable note and delete, and "Log a past session" for reading done away from the phone.
- **Reading goals:** books per week/month/year or between dates, pages or minutes per day/week/month/year, and custom goals counted by hand. Each shows current progress, target, remaining, percentage and the deadline or days left. Create, edit, pause, resume and delete (with undo). Messages are calm ("Any amount counts"), with no streaks or nagging.
- **Notes and highlights:** general notes and quotes, with title, page, tags and favorite, attached to a book; added from the book page, Home or a finished session; search across title, text, tags and book title with highlighted matches; filter by type, favorites, tag or book; grouped by book.
- **Statistics and history (Insights):** books added, completed, pages read, reading hours, reading now, average session; a year summary you can step back through; bar charts for books completed per month, pages per month, reading time per week and daily activity for 30 days (each with a tap-for-value and a table view); most read genres; recent activity. Everything is computed from your own records, and empty states explain what is needed.
- **Collections:** four automatic ones (Want to Read, Currently Reading, Completed, Favorites) plus seven starter collections (Recommended by Others, Educational, Personal Development, Business and Finance, Fiction, Philosophy, History). Create, rename, delete (with undo), add several books at once, remove books, and see collection statistics. Collections store book ids, so a book in many collections is still one record.
- **Reading calendar:** a month view shaded by reading activity; tap a day to see the books, time, pages and session notes.
- **Books to Discover (wishlist):** title, author, who recommended it, why, and priority; one tap adds it to the library as Want to Read (and to "Recommended by Others").
- **Rating and private review:** 1–5 stars, what I liked, what I learned, would I recommend it, personal review.
- **Reading reminders:** optional, off until you create one. "Time to read", "Continue your book" (names your current book) or "Review your goals", at a time and on chosen days, with an optional message. Permission is asked only when you turn one on; every reminder can be switched off or deleted.
- **Import and export:** full JSON backup (all records, preferences and cover images), CSV of the book list, reading history (sessions) and notes, and JSON import that is validated first, shows what it contains, and lets you merge (newer record wins) or replace (with a warning).
- **Settings:** your name, System/Light/Dark theme, four text sizes, reduce motion, reminders, categories, backup, privacy explanation, erase all data (two confirmations).

## Design

Deep Forest `#203B32`, Sage Green `#91A894`, Warm Cream `#F5F1E8`, Soft Beige `#E8DFD0`, Charcoal `#292D2A` and Muted Gold `#C5A46D`. Light mode is warm cream with forest green accents and charcoal text. Dark mode is its own palette of deep forest-charcoal surfaces with sage accents and gold highlights, so covers stay prominent. Serif (Source Serif 4) for book titles and editorial lines, Inter for everything else. Rounded book cards, soft shadows, spacious layouts, subtle transitions.

The icon is a foil-stamped book and branch on dark green cloth (`resources/icon-only.png`, with adaptive foreground and background). The splash is a full cloth-bound cover in the same foil.

Accessibility: text scales with the text-size setting; screen-reader labels on icon buttons and covers; radio, switch and checkbox roles; timer and chart values in live regions; chart table views; visible focus rings; touch targets of at least 44 px; reduced motion from the system or the in-app switch; layouts checked down to 320 px wide.

## Data architecture

- **Models** (`src/types/models.ts`): `Book`, `ProgressEntry` (reading activity), `ReadingSession`, `ReadingGoal`, `ReadingNote`, `ReadingCollection`, `BookReview`, `Recommendation`, `ReadingReminder`, `Category`, `CoverRecord`, `UserPreferences`, `ActiveSession`. Every record has an id and `createdAt` / `updatedAt`. Authors are stored on the book (not normalised); the author field suggests names already in your library.
- **IndexedDB** database `book-reader-management`: one object store per collection, `covers` for image Blobs, and `meta`. Numbered migrations in `src/database/db.ts` only add stores or indexes (v2 adds `bookId`/`date` indexes), so updates never drop data. If IndexedDB cannot be opened, a localStorage fallback keeps the app usable (without covers) and the Backup screen warns about it.
- **Store** (`src/services/store.ts`): data is loaded once, kept in memory and written through; each user action is one IndexedDB transaction (for example, deleting a book removes its notes, sessions, progress, review, cover and collection memberships together).
- **Validation** (`src/database/validate.ts`) runs on load, save and import: invalid records are skipped and counted, lengths and numbers are bounded, and relationships are repaired (records pointing at missing books are dropped; collections lose missing ids).
- **Cover images** are resized on the device (max 600 × 900, JPEG) and stored as Blobs in IndexedDB, never as base64 in localStorage. In a backup they are embedded as base64 data URLs and turned back into Blobs on restore, so a backup restores the covers on a new phone.
- **Backups** (`src/database/backup.ts`) are versioned JSON (`backupVersion`) with a path for upgrading older formats and a clear message for files from newer versions.
- Android cloud backup and device transfer are off (`allowBackup="false"` plus data extraction rules), so moving to a new phone is done with the JSON backup.

### Android permissions

| Permission | Why |
| --- | --- |
| `POST_NOTIFICATIONS` | Asked only when you turn on a reminder |
| `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK` | Added by the notifications plugin so reminders survive a restart |
| `WRITE/READ_EXTERNAL_STORAGE` (Android 10 and older only) | Saving an export to Documents |

`INTERNET`, `SCHEDULE_EXACT_ALARM` and `USE_EXACT_ALARM` are explicitly removed. Picking a cover uses the system file picker, so no camera or media permission is needed.

## Project layout

```
src/
  components/   UI kit, book cover/rows/tiles/picker/stars, bar chart, logo
  screens/      onboarding
  features/
    dashboard/  reading-progress/  library/  book-details/  reading-sessions/
    reading-goals/  reading-notes/  collections/ (incl. wishlist)  reading-history/ (calendar)
    insights/  settings/ (settings, privacy, backup, reminders, categories, more)
  database/     IndexedDB + migrations, preferences, validation, backup
  services/     store, covers, notifications, sharing/export, back handling, toasts
  hooks/        useNow
  types/        typed data models
  utils/        progress, goals, statistics, timer, CSV, dates, image processing, labels
  styles/       design tokens and themes
  test/         Vitest tests
scripts/        end-to-end smoke test (Playwright + Chrome)
resources/      icon and splash sources
android/        Capacitor Android Studio project
```

## Limitations

- The APK and AAB were not built in the development environment, because the Android SDK download host was not reachable there. The web build, unit tests, end-to-end tests and `npx cap sync android` all succeed; build the APK/AAB in Android Studio as described above and test on a real device before publishing.
- Book details are typed by hand: there is no online ISBN lookup or cover search, by design (no network).
- Reminders are inexact (no exact-alarm permission), so they can arrive a few minutes late when the phone is in deep sleep.
- Notifications and the share sheet work only in the Android app; in a desktop browser exports download as files and reminders are saved but not shown.
- Interface in English only. Dates use the day-month-year format.
- Data lives only on the device. Uninstalling the app or clearing its storage deletes it; export a backup first.

## Before publishing on Google Play

Create a signed release build, test on several devices (including Android 7 and the newest version), fill in the Data safety form (no data collected or shared; data stays on device), publish a privacy policy that matches the "Data architecture" and Privacy screen, and add store screenshots (`screenshots/` has 34 phone screenshots from the end-to-end test and a 1024 px icon).
