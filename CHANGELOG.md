# Changelog

## v3.0.0 — Patch #6 (Universal Rebrand to CeneBOARD) — December 2026

- **Universal CeneBOARD branding:** Renamed the app, package (`ceneboard`), Electron desktop product/protocol (`CeneBOARD`, `ceneboard://app/`, `CeneBOARD-v3.0.0-portable.exe`), localStorage keys (`ceneboard/workspace`, `ceneboard/meta`), backup filenames (`ceneboard-backup-*.json`), launchers, GitHub Actions artifact, README, tests, and fixtures to **CeneBOARD**.

## v3.0.0 — Patch #5 (Windows Desktop `.exe` Packaging) — December 2026

- **Standalone Windows `.exe` packaging (Electron + `electron-builder`):** Added `electron/main.cjs`, `build/icon.png`, `npm run dist:win` (portable single-file `.exe`), `npm run dist:win:installer` (NSIS installer), and `npm run desktop:dev`.
- **Persistent offline storage:** Registers a fixed, secure `ceneboard://app/` custom protocol so `localStorage` and `crypto.randomUUID()` persist reliably in `%APPDATA%\CeneBOARD` across launches without opening any local TCP port.
- **Native desktop polish:** Dark `#050506` startup background (no white flash), remembered window size, single-instance focus lock, and external `http:`/`https:` links opening in the default browser.
- **GitHub Actions Windows `.exe` builder:** Added `.github/workflows/build-exe.yml` to build and upload `CeneBOARD-v3.0.0-portable.exe` automatically on `windows-latest`.

## v3.0.0 — Patch #4 (Compact Accent Cards, Icon Badges, Status Pills & Progress Bars) — December 2026

- **Replaced generic SVG thumbnails on item cards:** Removed the bulky abstract `<Cover />` banners from `ItemTile` and `Inspector` view mode in favor of a compact **2.5px glowing top accent bar** and subtle top tint.
- **Smart Lucide icon / monogram badges (`ItemIconBadge`):** Added a crisp tinted icon badge beside every item title with automatic keyword matching (`Monitor`, `Globe`, `Sparkles`, `BookOpen`, `Cpu`, `FlaskConical`, etc.), an explicit **Card Icon** selector (including `Monogram (Initials)`) in Quick Add and Inspector Edit, and an optional backwards-compatible `icon` field in Schema v3.
- **Promoted semantic Status pills:** Automatically promotes a section's `Status` field into a color-coded header pill (emerald for Active/In Progress, blue for Completed/Done, amber for Planned/Paused, red for Blocked/Archived) without duplicating it in the metadata rows below.
- **Live linked-task progress bar:** Added a proportional glowing progress bar above each tile's linked tasks counter (`done/total`).

## v3.0.0 — Patch #3 (Top-Layer Hover Portal & Final QA Polish) — December 2026

- **Top-layer `ItemTile` hover preview (`createPortal`):** Portaled `.item-hover-split` (`Short Note` + `Tasks`) directly to `document.body` with `position: fixed; z-index: 80` and viewport right/bottom clamping so linked tasks and hover notes are never sliced off by `.panel-body` / `.panel` overflow or neighboring panels, and auto-dismiss cleanly on scroll/resize.
- **Overdue prefix consistency:** Prefixed overdue dates in the `ItemTile` hover preview with `Overdue · ` to match `TaskRow`.
- **`CascadingLinker` active link pill truncation:** Constrained long section/item link pills with `max-width: 100%` and inner text ellipsis so the `✕` unlink button never clips off-screen in Quick Add or Inspector.
- **`QuickAddNavMenu` Escape under hover:** Removed the CSS `:hover` override in favor of React state (`onMouseEnter` / `onMouseLeave` / `Escape`) so pressing `Escape` immediately closes the menu even while hovered.
- **Section header `+ Add` ellipsis & pinned validation errors:** Wrapped `+ Add <singularLabel>` in a block text `<span>` for clean ellipsis, and pinned `SectionSchemaModal`'s validation error banner directly above the footer so it stays visible even when scrolled to the bottom of the field list.
- **Elevated cross-tab conflict banner:** Elevated `DataBanner` (`sticky top-0 z-[85]`) above drawer/modal backdrops so conflict notices stay legible and actionable while overlays are open.
- **Tablet & mobile polish:** Hid desktop-only `Cols` / `Reset Sizes` and resize handles at `<= 960px` to match the single-column breakpoint, raised mobile (`<= 640px`) topbar/chevron/panel button touch targets to `>= 36px`, and separated `.task-check-btn`'s `36×36px` mobile hit target from its compact `18×18px` visual checkbox.

## v3.0.0 — Patch #2 (QA & Polish Sweep) — December 2026

### Responsive, Layout & Visual Polish
- **Mobile & tablet responsiveness (`<= 820px` / `<= 640px`):** Wrapped topbar controls cleanly, full-width mobile search, hid desktop-only `Cols`/`Reset Sizes` and resize handles on narrow screens, enlarged mobile touch targets (`>= 36px`), and eliminated horizontal page overflow at `390x844`.
- **Inspector drawer sticky footer (`1024x768`):** Restructured Inspector into a pinned header, scrollable body, and pinned footer so `Save changes` and `Cancel` are never clipped on shorter viewports; prevented header button crushing.
- **Overflow, truncation & contrast fixes:** Bounded long section titles, `+ Add` buttons, task link chips, and link filter dropdowns with clean ellipsis; shortened `ItemTile` hover header (`Tasks (N)` / `Due ↑`) so `↑` never clips; added compact 4-column header rules, visible thin panel scrollbars, and fixed the full-area custom color wheel input.
- **Offline font cleanliness:** Removed external Google Fonts `<link>` tags from `index.html` to eliminate offline TLS/network console errors.
- **Reduced motion & stationary pulse:** Replaced pulsing `transform: scale()` on the Setup Wizard highlight with a stationary `box-shadow` pulse and expanded `@media (prefers-reduced-motion: reduce)`.

### Accessibility & Keyboard Workflows
- Made `ItemTile` and `TaskRow` keyboard-focusable (`role="button"`, `tabIndex={0}`, `Enter`/`Space`), added global `:focus-visible` amber focus rings, and added descriptive `aria-label`s to modals, panel icon buttons, checkboxes, and star toggles.
- Added initial focus entry and focus restoration on unmount in `Backdrop.tsx`.
- Replaced nested interactive chips in `OnboardingModal` with accessible sibling buttons, and fixed `QuickAddNavMenu` blur handling plus added a touch/keyboard split chevron trigger.
- Added `/` (focus search) and `n` (open Quick Add Task) keyboard shortcuts.

### UX, Data Integrity & New Capabilities
- **1-step Undo on deletes:** Deleting a task, item, or section now displays an `Undo` action on the bottom-left toast (`5.5s`) to restore the previous snapshot.
- **Direct task entry points:** Added `+ Task` buttons in Today and All Tasks headers, `+ Add Linked Task` inside the Item Inspector, and `+ Add Task` in the flipped Section Tasks view.
- **Overdue deadline highlighting:** Past-due incomplete tasks now surface `Overdue · YYYY-MM-DD` in red across TaskRow and ItemTile hover previews.
- **URL / Link custom field type:** Added `'url'` to Schema v3 `FIELD_TYPES` with safe `http:`/`https:` link sanitization (`toSafeHref`) and clickable links in Inspector.
- **ExpandedModal search, filter & sort:** Added local search, task status filter, and sort selector inside Expanded View.
- **Safer Settings & validation:** Added `Reset workspace` in Settings backed by custom `ConfirmDelete` (removing native `window.confirm`), guarded cross-tab storage sync against overwriting active unsaved edits, validated duplicate section titles and duplicate field labels, fixed default section status order (`Planned` first), left blank Quick Add task notes empty instead of `'Added via Quick Add.'`, closed Inspector on `Save changes`, and aligned `ImportReview` to the amber modal theme.

## v3.0.0 — December 2026

### Architecture & Maintainability
- **Modularized `src/App.tsx`:** Extracted `useWorkspacePersistence`, `useWorkspaceShortcuts`, `useWorkspaceIndexes`, and `SettingsModal` using plain React with zero new runtime dependencies.
- **Decoupled `src/storage/` from `src/data/`:** Moved pure domain defaults (`DEFAULT_SECTION_COLOR`, `resolveSectionColor`, `isValidCalendarDate`, `normalizeDateForInput`, `getDefaultFluidRects`) into `src/domain/defaults.ts`.
- **Pointer Events layout interactions:** Upgraded `useLayoutInteractions` from mouse-only events to `PointerEvent` (`pointerdown`/`pointermove`/`pointerup`/`pointercancel`) with `touch-action: none` for touch, stylus, and trackpad support.
- **Cleaned up `src/styles/workspace.css`:** Removed unused prototype classes and added `@media (prefers-reduced-motion: reduce)` support.

### Performance (Zero New Runtime Dependencies)
- Removed synchronous render-body `serialise(ws)` from `App.tsx` and switched dirty-tracking to reference equality.
- Added a companion `ceneboard/meta` revision fingerprint key so saves skip full-workspace `JSON.parse`.
- Added memoized O(1) lookup and reverse-link maps (`useWorkspaceIndexes`), lazy-mounted `ItemTile` hover popups, `React.memo` on leaf components, and `useDeferredValue` on global search.
- Switched ID generation to `crypto.randomUUID()`, deep cloning to `structuredClone()`, and pruned orphaned `item.values` keys when fields are removed.

### Bug Fixes & Data Integrity
- **Critical:** Deduplicated colliding legacy v1/v2 project and research IDs during migration and remapped task links.
- Hardened Schema v3 validation to reject impossible calendar dates, empty titles, and reserved panel IDs (`panel-today`, `panel-all-tasks`).
- Fixed stale task link filters after section deletion, `Enter` saving in `UnsavedChangesModal`, `select` field default mismatch (`Active`), inline validation in Section Settings, `hexToRgba` zero-channel colors, `Enter` inside field inputs, Quick Add metadata dirty checks, Onboarding preset checkmark/count and case-duplicate handling, accent color clearing, `shortNote` global search, task delete confirmation, Inspector cover/accent editing, and modal `Tab` focus trapping.

### Testing, Tooling & CI
- Aligned `playwright` to `1.49.1` for Node `>=18.18` compatibility.
- Added `tests/v3-regressions.mjs` (22 E2E regression checks) and fast Vitest unit tests (`tests/unit/`).
- Added `.github/workflows/ci.yml`, `scripts/start-dashboard.sh`, and fixed the Windows `scripts/start-dashboard.cmd` boot race condition.
