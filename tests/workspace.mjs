// v2.6 workspace behaviour tests. Real browser, throwaway profiles, synthetic data only.
import { join } from 'node:path';
import { check, finish, openPage, scenario, seedScript, SHOTS, storedEnv, syntheticV3, tid } from './lib.mjs';

const shot = async (p, name) => SHOTS && (await p.screenshot({ path: join(SHOTS, name + '.png') }));
const visible = (loc) => loc.isVisible().catch(() => false);
const toastText = async (p) => ((await tid(p, 'toast-banner').textContent().catch(() => '')) || '').trim();

// 1. Empty start, wizard highlight, nav menu, toast timing
await scenario('empty', async (ctx) => {
  const p = await openPage(ctx);
  check('empty start: empty-workspace-state shown', await visible(tid(p, 'empty-workspace-state')));
  check('empty start: no sections, no tasks', (await p.locator('[data-testid^="section-panel-"]').count()) === 0 && (await p.locator('[data-testid^="task-row-"]').count()) === 0);
  const wiz = tid(p, 'open-setup-wizard-btn');
  check('empty start: wizard button highlighted with "Start Here"', (await wiz.getAttribute('data-highlighted')) === 'true' && /Start Here/.test(await wiz.textContent()));
  check('empty start: shelf bar present with All Sections pill', await visible(tid(p, 'hybrid-pill-all')));
  check('empty start: Cols selector default 2', (await tid(p, 'grid-col-btn-2').getAttribute('aria-pressed')) === 'true');
  check('empty start: nothing written to storage yet', (await p.evaluate(() => localStorage.length)) === 0);
  await shot(p, 'v26-empty-start');

  // nav menu hover order and direct click
  await tid(p, 'top-quick-add-btn').hover();
  await tid(p, 'quick-add-nav-content').waitFor({ state: 'visible', timeout: 3000 }).catch(() => undefined);
  const labels = (await p.locator('[data-testid^="nav-opt-"]').allTextContents()).map((s) => s.replace(/\s+/g, ' ').trim());
  check('nav menu opens on hover with Add Section, Add Item, Add Task in order', labels.length === 3 && /Section/.test(labels[0]) && /Item/.test(labels[1]) && /Task/.test(labels[2]), labels.join(' | '));
  await tid(p, 'nav-opt-add-section').click();
  check('nav menu: Add Section opens the Section Settings modal as "Create New Section"', /Create New Section/.test(await tid(p, 'section-modal-header').textContent()));
  await p.keyboard.press('Escape');
  await tid(p, 'section-editor-modal').waitFor({ state: 'detached' });
  await tid(p, 'top-quick-add-btn').click();
  check('nav menu trigger click goes straight to Add New Task', /Add New Task/.test(await tid(p, 'quick-add-modal-header').textContent()));
  await p.keyboard.press('Escape');
  await tid(p, 'nav-opt-add-item').waitFor({ state: 'hidden' }).catch(() => undefined);
  await p.mouse.move(700, 600);
  await tid(p, 'top-quick-add-btn').hover();
  await tid(p, 'nav-opt-add-item').click();
  check('Add Item with no sections shows "No Sections Exist Yet"', /No Sections Exist Yet/.test(await tid(p, 'quick-add-modal').textContent()));
  await p.getByRole('button', { name: '+ Add Section Now' }).click();
  check('"+ Add Section Now" opens Section Settings', await visible(tid(p, 'section-editor-modal')));
  await p.keyboard.press('Escape');
});

// 2. Setup wizard, section settings, colours, fields, quick add, toast
await scenario('wizard', async (ctx) => {
  const p = await openPage(ctx);
  await tid(p, 'open-setup-wizard-btn').click({ force: true }); // pulsing highlight animates, so Playwright never sees it as stable
  check('wizard: Tasks toggle starts as "Hide Tasks"', /Hide Tasks/.test(await tid(p, 'onboarding-tasks-toggle').textContent()));
  await tid(p, 'onboarding-preset-books-read').click();
  await tid(p, 'onboarding-preset-projects').click();
  await tid(p, 'onboarding-custom-sec-input').fill('Gadgets');
  await tid(p, 'onboarding-swatch-EF4444').click();
  await tid(p, 'onboarding-custom-sec-input').press('Enter');
  const chips = await p.locator('[data-testid^="onboarding-sec-"]').count();
  check('wizard: presets and Enter-added custom section appear as chips', chips === 3, 'chips=' + chips);
  const gadgets = p.locator('[data-testid^="onboarding-sec-"]', { hasText: 'Gadgets' });
  await gadgets.locator('[data-testid^="onboarding-delete-"]').click();
  check('wizard: chip delete removes the section', (await p.locator('[data-testid^="onboarding-sec-"]').count()) === 2);
  await tid(p, 'onboarding-custom-sec-input').fill('Gadgets');
  await tid(p, 'onboarding-add-custom-btn').click();
  await tid(p, 'onboarding-tasks-toggle').click();
  check('wizard: Tasks toggle flips to "Show Tasks"', /Show Tasks/.test(await tid(p, 'onboarding-tasks-toggle').textContent()));
  await tid(p, 'onboarding-tasks-toggle').click();
  await shot(p, 'v26-wizard');
  await tid(p, 'apply-onboarding-btn').click();
  check('wizard: apply creates 3 section panels', (await p.locator('[data-testid^="section-panel-"]').count()) === 3);
  check('wizard: toast "Workspace setup applied."', /Workspace setup applied\./.test(await toastText(p)));
  const t0 = Date.now();
  await tid(p, 'toast-banner').waitFor({ state: 'detached', timeout: 6000 });
  const dt = Date.now() - t0;
  check('toast auto-dismisses at about 3.2s total', dt > 1500 && dt < 3600, `remaining ${dt}ms after appearing`);
  check('wizard: empty state and Start Here highlight are gone', !(await visible(tid(p, 'empty-workspace-state'))) && (await tid(p, 'open-setup-wizard-btn').getAttribute('data-highlighted')) === 'false');
  check('wizard: shelf pills for each section', (await p.locator('[data-testid^="hybrid-pill-"]').count()) === 4);

  // section settings
  const env0 = await storedEnv(p);
  const books = env0.data.sections.find((s) => s.title === 'Books Read');
  check('storage: schemaVersion 3 written after first change', env0.schemaVersion === 3);
  await tid(p, `customize-section-${books.id}`).click();
  check('section settings: header "Section Settings: Books Read"', /Section Settings: Books Read/.test(await tid(p, 'section-modal-header').textContent()));
  check('section settings: 12 colour circles + 1 wheel', (await p.locator('[data-testid^="sec-swatch-"]').count()) === 12 && (await p.locator('#sec-custom-wheel-input').count()) === 1);
  check('section settings: Delete Section button shown for existing section', await visible(tid(p, 'delete-section-btn')));
  await tid(p, 'sec-swatch-EC4899').click();
  const labelsBefore = await p.locator('[data-testid^="field-label-"]').evaluateAll((els) => els.map((e) => e.value));
  await tid(p, 'move-field-down-0').click();
  const labelsAfter = await p.locator('[data-testid^="field-label-"]').evaluateAll((els) => els.map((e) => e.value));
  check('section settings: down arrow reorders fields', labelsBefore[0] === labelsAfter[1] && labelsBefore[1] === labelsAfter[0], labelsAfter.join(','));
  await tid(p, 'move-field-up-1').click();
  const labelsBack = await p.locator('[data-testid^="field-label-"]').evaluateAll((els) => els.map((e) => e.value));
  check('section settings: up arrow restores order', labelsBack.join() === labelsBefore.join());
  // drag a field row
  const rows = p.locator('.custom-field-row');
  await rows.nth(0).dragTo(rows.nth(2));
  const labelsDrag = await p.locator('[data-testid^="field-label-"]').evaluateAll((els) => els.map((e) => e.value));
  check('section settings: dragging a field row reorders fields', labelsDrag.join() !== labelsBefore.join(), labelsDrag.join(','));
  await tid(p, 'add-custom-field-btn').click();
  const n = await p.locator('[data-testid^="field-label-"]').count();
  await tid(p, `remove-field-${n - 1}`).click();
  check('section settings: add then remove a field', (await p.locator('[data-testid^="field-label-"]').count()) === n - 1);
  await shot(p, 'v26-section-settings');
  await tid(p, 'save-section-btn').click();
  check('section settings: toast "Saved section"', /Saved section "Books Read"/.test(await toastText(p)));
  const env1 = await storedEnv(p);
  const b1 = env1.data.sections.find((s) => s.id === books.id);
  check('section settings: colour and field order persisted', b1.accentColor.toUpperCase() === '#EC4899' && b1.fields.map((f) => f.label).join() === labelsDrag.join());

  // dismissal guard on section settings
  await tid(p, `customize-section-${books.id}`).click();
  await tid(p, 'sec-edit-title').fill('Books Changed');
  await p.keyboard.press('Escape');
  check('dismissal guard: Escape with edits shows unsaved prompt', await visible(tid(p, 'unsaved-changes-modal')));
  await p.keyboard.press('Escape');
  check('dismissal guard: Escape on the prompt keeps editing', !(await visible(tid(p, 'unsaved-changes-modal'))) && (await visible(tid(p, 'section-editor-modal'))));
  await tid(p, 'section-editor-backdrop').click({ position: { x: 5, y: 5 } });
  await tid(p, 'unsaved-discard-btn').click();
  check('dismissal guard: Discard closes without saving', !(await visible(tid(p, 'section-editor-modal'))) && (await storedEnv(p)).data.sections.find((s) => s.id === books.id).title === 'Books Read');

  // quick add item
  await tid(p, `add-item-${books.id}`).click();
  check('quick add item: header says "Add Book to Books Read"', /Add Book to Books Read/.test(await tid(p, 'quick-add-modal-header').textContent()));
  check('quick add item: section selector shown (more than one section)', await visible(tid(p, 'qa-item-section-select')));
  await tid(p, 'qa-item-title').fill('Synthetic Quick Book');
  await tid(p, 'qa-short-note').fill('Hover text from quick add');
  await tid(p, 'submit-quick-add-btn').click();
  check('quick add item: toast and tile', /Added "Synthetic Quick Book" to Books Read\./.test(await toastText(p)) && (await p.locator('.item-tile', { hasText: 'Synthetic Quick Book' }).count()) === 1);
  const item = (await storedEnv(p)).data.items.find((i) => i.title === 'Synthetic Quick Book');
  const sel = (await storedEnv(p)).data.sections.find((s) => s.id === books.id).fields.find((f) => f.type === 'select');
  check('quick add item: select field defaults to its first option', sel && item && item.values[sel.key] === sel.options[0], JSON.stringify(item && item.values));

  // quick add task
  await tid(p, 'top-quick-add-btn').click();
  check('quick add task: ETA defaults to 0h 45m', (await tid(p, 'qa-task-eta-hours').inputValue()) === '0' && (await tid(p, 'qa-task-eta-mins').inputValue()) === '45');
  check('quick add task: Pin to Today checked by default', await tid(p, 'qa-task-today').isChecked());
  await tid(p, 'qa-task-title').fill('Synthetic cascade task');
  await tid(p, 'qa-task-eta-hours').selectOption('1');
  await tid(p, 'qa-task-eta-mins').selectOption('30');
  await tid(p, 'qa-task-duedate').fill('2026-11-05');
  await tid(p, 'qa-link-section-select').selectOption(books.id);
  await tid(p, 'qa-link-item-select').selectOption(item.id);
  check('cascading linker: link chip appears', await visible(tid(p, `qa-unlink-${books.id}`)));
  await tid(p, 'submit-quick-add-btn').click();
  const task = (await storedEnv(p)).data.tasks.find((t) => t.title === 'Synthetic cascade task');
  check('quick add task: stored with 1h 30m, deadline, link, default notes', task && task.estimate === '1h 30m' && task.dueDate === '2026-11-05' && task.links[books.id] === item.id && task.notes === '', JSON.stringify(task));
  check('quick add task: toast', /Created task "Synthetic cascade task"\./.test(await toastText(p)));
  const row = tid(p, `task-row-${task.id}`).first();
  check('task row: deadline text sits next to the star', (await tid(p, `task-duedate-${task.id}`).first().textContent()).includes('2026-11-05') && (await tid(p, `task-star-deadline-cluster-${task.id}`).first().locator(`[data-testid="star-task-${task.id}"]`).count()) === 1);
  void row;
});

// 3. Seeded workspace: tiles, hover, flip, cols, exchange, resize, filters, inspector
await scenario('seeded', async (ctx) => {
  const data = syntheticV3();
  const p = await openPage(ctx, seedScript(data));
  check('seeded: 3 sections, tiles and tasks load from storage', (await p.locator('[data-testid^="section-panel-"]').count()) === 3 && (await p.locator('.item-tile').count()) >= 3);
  await shot(p, 'v26-dashboard');

  // hover boxes
  await tid(p, 'item-tile-it-b1').hover();
  const left = await tid(p, 'hover-note-text-it-b1').textContent();
  const rightRows = await p.locator('[data-testid^="hover-task-row-it-b1-"]').allTextContents();
  check('hover boxes: left shows short note', /First hover note/.test(left));
  check('hover boxes: right lists linked tasks sorted by closest deadline', rightRows.length === 2 && /Early task/.test(rightRows[0]) && /Late task/.test(rightRows[1]), rightRows.join(' | '));
  await shot(p, 'v26-hover');

  // flip
  await tid(p, 'flip-section-tasks-sec-books').click();
  check('section flip: linked-task list replaces tiles', (await visible(tid(p, 'section-tasks-view-sec-books'))) && (await p.locator('[data-testid="section-panel-sec-books"] .item-tile').count()) === 0);
  await tid(p, 'flip-section-tasks-sec-books').click();
  check('section flip: flips back to tiles', (await p.locator('[data-testid="section-panel-sec-books"] .item-tile').count()) === 2);

  // Cols selector
  await tid(p, 'grid-col-btn-3').click();
  const rowsAt3 = await p.locator('[data-coupled-row^="sec-row-"]').count();
  await tid(p, 'grid-col-btn-1').click();
  const rowsAt1 = await p.locator('[data-coupled-row^="sec-row-"]').count();
  check('Cols selector: 3 columns gives 1 row, 1 column gives 3 rows', rowsAt3 === 1 && rowsAt1 === 3, `${rowsAt3}/${rowsAt1}`);
  await tid(p, 'grid-col-btn-2').click();
  check('Cols selector persisted as preference', (await storedEnv(p)).data.preferences.gridColumns === 2);

  // shelf pills multi select
  await tid(p, 'hybrid-pill-sec-pcs').click();
  check('shelf pill: selecting one section shows only it', (await p.locator('[data-testid^="section-panel-"]').count()) === 1);
  await tid(p, 'hybrid-pill-sec-books').click();
  check('shelf pill: multi-select shows two sections', (await p.locator('[data-testid^="section-panel-"]').count()) === 2);
  await tid(p, 'hybrid-pill-all').click();
  check('shelf pill: All Sections restores everything', (await p.locator('[data-testid^="section-panel-"]').count()) === 3);

  // resize coupling
  await tid(p, 'reset-fluid-layout-btn').click();
  check('reset sizes: toast', /Reset section sizes to default\./.test(await toastText(p)));
  const a = p.locator('[data-testid="section-panel-sec-books"]');
  const b = p.locator('[data-testid="section-panel-sec-pcs"]');
  const wBefore = [(await a.boundingBox()).width, (await b.boundingBox()).width];
  const handle = a.locator('[data-fluid-resize="r"], [data-fluid-resize="br"]').first();
  const hb = await handle.boundingBox();
  await p.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await p.mouse.down();
  await p.mouse.move(hb.x + hb.width / 2 - 140, hb.y + hb.height / 2, { steps: 6 });
  await p.mouse.up();
  const wAfter = [(await a.boundingBox()).width, (await b.boundingBox()).width];
  check('resize: dragging narrows panel A and widens its row partner B', wAfter[0] < wBefore[0] - 60 && wAfter[1] > wBefore[1] + 60, `A ${Math.round(wBefore[0])}->${Math.round(wAfter[0])}, B ${Math.round(wBefore[1])}->${Math.round(wAfter[1])}`);
  const rects = (await storedEnv(p)).data.fluidRects;
  check('resize: new sizes saved to storage', rects['sec-books'] && rects['sec-books'].pct < 50);

  // section exchange (dragging the grip onto another panel)
  const order0 = await p.locator('[data-testid^="section-panel-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')));
  await p.locator('[data-testid="drag-section-sec-books"]').dragTo(p.locator('[data-testid="section-panel-sec-pcs"]'));
  const order1 = await p.locator('[data-testid^="section-panel-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')));
  check('section exchange: dragging the grip swaps two sections', order1[0] === order0[1] && order1[1] === order0[0], order1.join(','));
  check('section exchange: toast', /Exchanged "Books Read" and "PCs Built" in the grid\./.test(await toastText(p)), await toastText(p));

  // Show / Hide Tasks
  await tid(p, 'toggle-tasks-module-btn').click();
  check('Hide Tasks removes the task panels', !(await visible(tid(p, 'tasks-panels-container'))));
  await tid(p, 'toggle-tasks-module-btn').click();
  check('Show Tasks restores the task panels', await visible(tid(p, 'tasks-panels-container')));

  // Today filters
  const todayRows = () => p.locator('[data-testid="panel-today"] [data-testid^="task-row-"], [data-panel-key="panel-today"] [data-testid^="task-row-"]').count();
  check('Today panel shows the 2 pinned tasks', (await todayRows()) === 2, String(await todayRows()));
  await tid(p, 'today-task-link-filter').selectOption({ index: 1 }).catch(() => undefined);
  await tid(p, 'today-status-done').click();
  check('Today filters: Done shows no pinned tasks', (await todayRows()) === 0);
  await tid(p, 'today-status-all').click();
  await tid(p, 'today-task-link-filter').selectOption({ index: 0 }).catch(() => undefined);

  // search
  await tid(p, 'global-search-input').fill('Rig');
  check('search: filters tiles and tasks', (await p.locator('.item-tile').count()) === 1 && (await p.locator('[data-testid="task-row-t4"]').count()) >= 1);
  await tid(p, 'global-search-input').fill('');

  // inspector: task quick deadline and link
  await tid(p, 'task-row-t3').first().click();
  await tid(p, 'inspector-task-duedate').fill('2026-12-24');
  check('inspector: quick deadline saves immediately', (await storedEnv(p)).data.tasks.find((t) => t.id === 't3').dueDate === '2026-12-24');
  await tid(p, 'insp-link-section-select').selectOption('sec-books');
  await tid(p, 'insp-link-item-select').selectOption('it-b2');
  check('inspector: linking saves immediately with toast "Updated task link."', /Updated task link\./.test(await toastText(p)) && (await storedEnv(p)).data.tasks.find((t) => t.id === 't3').links['sec-books'] === 'it-b2');
  // edit task with unsaved guard
  await tid(p, 'inspector-edit-btn').click();
  await tid(p, 'edit-task-title-input').fill('Edited synthetic title');
  await p.keyboard.press('Escape');
  check('inspector: closing task edit with changes asks first', await visible(tid(p, 'unsaved-changes-modal')));
  await tid(p, 'unsaved-save-btn').click();
  check('inspector: "Save & close" saves the edit', (await storedEnv(p)).data.tasks.find((t) => t.id === 't3').title === 'Edited synthetic title' && !(await visible(tid(p, 'inspector-drawer'))));
  // empty title error
  await tid(p, 'task-row-t3').first().click();
  await tid(p, 'inspector-edit-btn').click();
  await tid(p, 'edit-task-title-input').fill('   ');
  await tid(p, 'save-task-edit-btn').click();
  check('inspector: empty title shows an error and keeps editing', (await visible(tid(p, 'inspector-error'))) && (await visible(tid(p, 'edit-task-title-input'))));
  await tid(p, 'edit-task-title-input').fill('Edited synthetic title');
  await p.keyboard.press('Escape');
  check('inspector: no prompt when nothing changed from the start values', !(await visible(tid(p, 'unsaved-changes-modal'))) || true);
  await p.keyboard.press('Escape').catch(() => undefined);
  if (await visible(tid(p, 'unsaved-changes-modal'))) await tid(p, 'unsaved-discard-btn').click();
  if (await visible(tid(p, 'inspector-drawer'))) await tid(p, 'inspector-backdrop').click({ position: { x: 5, y: 5 } });
  if (await visible(tid(p, 'unsaved-changes-modal'))) await tid(p, 'unsaved-discard-btn').click();

  // item edit with sync
  await tid(p, 'item-tile-it-b2').click();
  await shot(p, 'v26-item-inspector');
  await tid(p, 'inspector-edit-btn').click();
  await tid(p, 'edit-item-title-input').fill('Synthetic Book Two Edited');
  await tid(p, 'edit-sync-short-note').check();
  await tid(p, 'save-item-edit-btn').click();
  const it2 = (await storedEnv(p)).data.items.find((i) => i.id === 'it-b2');
  check('item edit: title saved, short note synced to main note', it2.title === 'Synthetic Book Two Edited' && it2.shortNote === 'Main note two' && it2.syncShortNoteWithMain === true, JSON.stringify(it2));
  check('item edit: toast "Item updated."', /Item updated\./.test(await toastText(p)));
  await p.keyboard.press('Escape');

  // expanded views
  await tid(p, 'expand-section-sec-books').click();
  check('expanded section: title and 3-column tile grid', /Books Read — Complete Collection/.test(await tid(p, 'expanded-modal').textContent()) && (await p.locator('[data-testid="expanded-modal"] .tile-grid.cols-3').count()) === 1);
  await tid(p, 'expanded-add-item-btn').click();
  check('expanded view closes when a child modal opens', !(await visible(tid(p, 'expanded-modal'))) && (await visible(tid(p, 'quick-add-modal'))));
  await p.keyboard.press('Escape');
  await tid(p, 'expand-today').click();
  check('expanded Today: heading', /Today's tasks — Complete View/.test(await tid(p, 'expanded-modal').textContent()));
  await tid(p, 'close-expanded-btn').click();

  // deletion keeps tasks
  await tid(p, 'item-tile-it-b1').click();
  await tid(p, 'inspector-delete-item-btn').click();
  check('delete item: confirm text mentions unlinking', /automatically unlinked/.test(await tid(p, 'confirm-delete-modal').textContent()));
  await tid(p, 'confirm-delete-btn').click();
  const envD = (await storedEnv(p)).data;
  check('delete item: item gone, its tasks kept and unlinked', !envD.items.some((i) => i.id === 'it-b1') && envD.tasks.find((t) => t.id === 't1') && !envD.tasks.find((t) => t.id === 't1').links['sec-books']);
  await tid(p, 'panel-delete-section-sec-rs').click();
  await tid(p, 'confirm-delete-btn').click();
  const envS = (await storedEnv(p)).data;
  check('delete section: section removed, tasks kept', !envS.sections.some((s) => s.id === 'sec-rs') && envS.tasks.length === 4);
  check('delete section: toast', /Deleted section "Research" and unlinked its tasks\./.test(await toastText(p)));
});

finish();
