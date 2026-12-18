# CeneBOARD: Personal Task, Project & Research Workspace

A dark, fluid dashboard for your own sections (Projects, Books Read, PCs Built, Research or anything you define), their items and your tasks, built with **React 18**, **TypeScript**, **Tailwind CSS 3** and **Vite 6**. It runs on your own computer only: there's no server-side storage, account, cloud service, AI integration or telemetry (when online, `index.html` loads Inter and JetBrains Mono from Google Fonts with local system fallbacks).

> **Status:** v3.0.0 (hardened v2.6 workspace design: 20 bug fixes, O(1) lookup indexes, companion revision key, and full Schema v3 backup compatibility; December 2026). Your data is saved automatically in this browser's localStorage. **localStorage isn't a backup, isn't encrypted and doesn't sync.** Export a backup regularly (see [Backups](#backups-export-and-import)).

---

## Run it on your laptop

Requires **Node.js 18.18 or newer** and **Git**. No global packages are needed.

### First-time setup

```bash
git clone https://github.com/CeneVspeed/CeneBOARD.git
cd CeneBOARD
npm ci
```

### Start

```bash
npm start
```

This builds the app and serves it at **http://localhost:5173**. Open that exact address in your usual browser.

On Windows you can double-click `scripts\start-dashboard.cmd` instead. It installs dependencies on first run, opens the browser and starts the server.

- The server listens only on this computer (`localhost`, loopback). Other devices on your network can't reach it.
- The port is fixed (`strictPort`). If 5173 is already in use, it stops with "Port 5173 is already in use" instead of switching to another port. That usually means the dashboard is already running in another window.

### Stop

Press **Ctrl+C** in the terminal window (or close the window). Your data stays in the browser.

### Reopen later

Run `npm start` again (or double-click the launcher), then open **http://localhost:5173**.

Your data belongs to one **browser profile** and one **exact address**. To see the same data you must:

- use the same browser and profile (not a private/incognito window), and
- use `http://localhost:5173`. Note that `http://127.0.0.1:5173` or another port counts as a different site, with separate, empty storage.

Clearing site data or browsing history for localhost in your browser deletes the dashboard data. Export a backup first.

### Update to a newer version

```bash
git pull
npm ci
npm start
```

Updating the code doesn't touch your browser data. Export a backup before updating anyway.

### Other commands

```bash
npm run dev        # development server with hot reload (also http://localhost:5173)
npm run build      # type-check (tsc -b) and build to dist/
npm run lint       # ESLint, zero warnings allowed
npm run test:e2e   # browser tests (see Verification)
```

---

## Saving and storage

- Sections (with their fields), items, tasks, panel sizes, the selected shelf sections and layout preferences (Cols, Hide Tasks) are saved automatically after each change.
- Not saved: open dialogs, search and filter text, and flipped section views.
- A brand-new workspace starts **empty** (the Setup Wizard button is highlighted) and nothing is written to storage until you change something.
- Settings → **Your data** shows the save status and the last save time.

### Storage format

One localStorage key, `ceneboard/workspace`, holds a versioned JSON envelope:

```json
{
  "app": "ceneboard",
  "schemaVersion": 3,
  "revision": 12,
  "savedAt": "2026-10-28T11:45:00.000Z",
  "data": {
    "sections": [],
    "items": [],
    "tasks": [],
    "fluidRects": {},
    "selectedSectionIds": [],
    "preferences": { "compactDensity": true, "tasksEnabled": true, "tasksCollapsed": false, "layoutMode": "fluid", "gridColumns": 2, "hasCompletedOnboarding": false }
  }
}
```

A task links to at most one item per section (`links: { [sectionId]: itemId }`). Items hold their field values by field key.

### Schema 3 migration and compatibility

- Schema 1 and 2 data (v1.0 to v1.3) and backups of those versions are still accepted. They are migrated **in memory**: projects and research topics become the sections **Projects** and **Research** (with their fields), task links to them are kept as section links, and each section's saved order becomes its list order. The stored copy is upgraded to schema 3 on the next save. The import dialog notes when a backup is from an older version.
- The v1.3 manual drag ordering of tasks and items and the Active Focus bar are not part of the v2.6 design and were removed. Existing order is kept as list order.
- **Older app versions can't read schema 3.** They show the "newer schema version" warning and never overwrite the data. Export a backup before switching versions.
- Anything newer than schema 3 is treated as unsupported and is never overwritten.

At startup the saved value is read and fully validated **before** any automatic saving is turned on. That covers types, allowed values, unique IDs, and links that point to existing records.

### When something goes wrong

| Situation | What happens |
|---|---|
| Saved data is corrupted or invalid | A warning banner appears and saving is paused, so the saved data is never overwritten. Options: **Download saved data** (the raw stored text), **Import backup**, or **Discard and start fresh** (asks for confirmation). |
| Saved data comes from a newer schema version | Same as above. It's never overwritten automatically. |
| A save fails (e.g. storage full) | A red banner says your latest changes couldn't be saved and exist only in this tab. Options: **Retry** or **Export backup**. |
| localStorage is unavailable (blocked by browser settings) | The app works but warns that nothing will be saved. |
| The dashboard is changed in another tab | A tab with no unsaved changes loads the newer data and shows a notice. If both tabs have changes, saving pauses and a banner offers **Load latest** or **Keep this tab's version**. A tab never silently overwrites a newer save. |

---

## Backups: export and import

Open **Settings** (gear icon) → **Your data**.

- **Export backup** downloads `ceneboard-backup-YYYY-MM-DD_HH-MM-SS.json`. It contains `app`, `kind: "backup"`, `schemaVersion`, `exportedAt` and all data.
- **Import backup** reads a backup file and validates it completely **before** changing anything.
  - Invalid files are rejected with an explanation (not JSON, not a dashboard backup, unsupported schema version, missing or invalid fields, duplicate IDs, links to missing records), and the dialog confirms that **nothing was changed**.
  - Valid files show a summary comparing current and backup counts (tasks, sections, items). You can **Export current data first**, then confirm **Replace data**.
  - Import **replaces** everything. It doesn't merge. If saving the imported data fails, your current data stays.
- Keep backups somewhere safe on your computer. **Don't commit personal backups to Git.** `.gitignore` excludes `ceneboard-backup-*.json` and `ceneboard-unreadable-saved-data-*.json`.

---

## What's new in v3.0.0

- **Data integrity & migration hardening:** Deduplicates legacy v1/v2 item IDs across Projects and Research during migration, validates real calendar dates, rejects empty titles and reserved panel IDs in backups, and prunes orphaned `item.values` keys when fields are removed.
- **Performance & responsiveness (zero new runtime dependencies):** Eliminates render-body full-workspace serialization, adds a companion `ceneboard/meta` revision key to skip full `JSON.parse` on writes, introduces memoized O(1) entity and reverse-link indexes (`useWorkspaceIndexes`), lazy-mounts item hover boxes, wraps leaf components in `React.memo`, and defers global search updates.
- **UI, keyboard & QA polish:** Fixes stale task link filters after section deletion, `Enter` saving in `UnsavedChangesModal`, `select` field default consistency (`Active`), inline validation in Section Settings, `hexToRgba` zero-channel colors, `shortNote` global search, task delete confirmation, Inspector cover/accent editing, modal `Tab` focus trapping, `prefers-reduced-motion` support, and Windows launcher boot timing.
- **100% Schema v3 backup compatibility:** Existing v1, v2, and v3 backups import and export without changes.

## Features (v3.0.0)

- **Setup Wizard** (highlighted with "Start Here" on an empty workspace): pick preset sections (Projects, Books Read, PCs Built, Research), add custom sections with Enter and a colour swatch, remove chips, and choose Hide/Show Tasks. Apply creates only the sections you picked, with no template items.
- **+ Quick Add** is a hover navigation menu (Add Section, Add Item, Add Task). Clicking the button itself opens Add Task. Built in plain React and CSS in the shadcn/ui style, with no new dependency.
- **Section settings:** title, singular item name, 12 colour circles plus a colour wheel, cover on/off, and custom fields (short text, long text, number, date, select with options, list). Reorder fields with the arrows or by dragging, mark fields **On card**, and delete the section (its tasks are kept and unlinked).
- **Items:** tiles with a cover, the On-card fields and a linked-task summary. Hovering a tile shows two boxes: the Short Note (left, up to 150 characters, optionally synced with the main note) and Linked Tasks sorted by closest deadline (right).
- **Tasks:** title, notes, priority, ETA picker (default 0h 45m), deadline shown next to the star, Pin to Today, and a cascading linker (choose a section, then an item) used in Quick Add, Edit and the inspector. The inspector changes the deadline and links immediately.
- **Fluid layout:** Today's tasks, All tasks and each section are resizable panels. Resizing a panel adjusts its row partner, Reset Sizes restores defaults, and the Cols selector (1 to 4) sets the number of columns. Drag a section's grip onto another section to exchange them. The shelf bar selects which sections are shown (multi-select). Hide Tasks / Show Tasks collapses the task panels.
- **Section flip:** the Tasks button flips a section to the list of tasks linked to its items.
- **Filters and search:** Today and All tasks each have a link filter and an All / Open / Done filter. Global search covers sections, items, tasks and custom fields.
- **Complete views:** every panel opens in a larger overlay.
- **Closing and keys:** Escape closes only the top-most layer (unsaved prompt, confirm, import review, section settings, Quick Add, wizard, settings, inspector, complete view). Enter submits the active form. Closing a form with unsaved changes asks **Keep editing**, **Discard changes** or **Save & close**.
- **Deleting** an item or a section keeps its tasks and only removes the links. There is no undo, so restore from a backup if needed.
- Toasts confirm actions and disappear after about 3 seconds.

## Layout

- **Top bar:** app name, global search, Setup Wizard, Quick Add and settings. **Shelf bar** below it: section pills, Cols, Reset Sizes and Hide/Show Tasks.
- The canvas scrolls vertically. Panel sizes are saved. On narrow screens the panels stack in one column.

## Data model

| Collection | Notes |
|---|---|
| `CustomSection` | Title, singular label, accent colour, cover on/off and an ordered list of `fields`. |
| `SectionItem` | Belongs to one section. Field values by key, short note, cover variant. |
| `Task` | Independent records. Optional deadline, ETA, priority, Today pin and `links` (at most one item per section). |
| Today's tasks | A **filtered view** of tasks with `isToday === true`. No records are duplicated. |

Types are in `src/types/workspace.ts` and `src/storage/schema.ts`. The preset sections are in `src/data/initialData.ts`.

## Limitations

- Data lives in one browser profile at one address. It isn't encrypted, isn't synced, and is lost if you clear that site's browser data. Regular exports are your backup.
- Import replaces all data. There's no merging.
- Cross-tab handling detects conflicts and lets you choose. It doesn't merge changes from two tabs.
- A section with an empty title is not saved.
- Manual drag ordering of tasks and items and the Active Focus bar from v1.3 were removed in v2.6.
- Native drag and drop needs a mouse or trackpad.
- `npm audit` reports advisories only in build-time dependencies. Forced fixes weren't applied.

## Verification

Tests live in `tests/` and run in Chromium (Playwright) against the production build at http://localhost:5173. Every test uses fresh temporary browser profiles, so your real browser data is never touched. Import tests use synthetic files in `tests/fixtures/` only.

```bash
npx playwright install chromium   # once
npm run test:e2e                  # builds and starts the preview server if it isn't running
SAVE_RESULTS=1 npm run test:e2e   # also writes verification/*-results.txt and screenshots
```

- `tests/workspace.mjs`: empty start and wizard, navigation menu, toast timing, section settings (colours, field ordering, dismissal guards), Quick Add, cascading linker, hover boxes, section flip, Cols, shelf pills, resizing, section exchange, Hide/Show Tasks, Today filters, search, inspector and edit flows, expanded views, and deleting items and sections.
- `tests/persistence.mjs`: reload persistence, export, migration of schema 1 storage, import review and rejected files, newer-version protection and two-tab sync.

Not covered by automated tests: the mobile layout, touch input, the corrupted-data banner, failed saves and a real browser restart. The v1.3 suites were retired with the old four-panel UI.

Results from the last run are in `verification/`, and screenshots are in `verification/screenshots/`.

## Project structure

```text
index.html                 entry HTML (Inter + JetBrains Mono, favicon)
src/main.tsx               React root
src/App.tsx                state, persistence, overlays and layout
src/styles/workspace.css   v2.6 visual styles (ported from the prototype)
src/index.css              Tailwind base
src/types/workspace.ts     domain types
src/data/                  presets, helpers, layout maths, drafts and deletion
src/hooks/useLayoutInteractions.ts   resize and section exchange
src/components/            panels, tiles, modals, inspector, nav menu, toast
src/storage/               schema, localStorage envelope, legacy types and migration
scripts/start-dashboard.cmd  Windows launcher
tests/                     browser tests and synthetic fixtures
public/favicon.svg
verification/              latest test results and screenshots
```
