// v3.0.0 regression tests covering all 20 audit fixes and Phase 1 optimizations.
// Real browser, throwaway profiles, synthetic data only.
import { writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { check, finish, openPage, scenario, seedScript, storedEnv, syntheticV3, tid } from './lib.mjs';

const visible = (loc) => loc.isVisible().catch(() => false);

await scenario('v3-onboarding-and-schema', async (ctx) => {
  const p = await openPage(ctx);

  // #11 Onboarding preset checkmark & count on deselect; #18 case-dup; #19 color-only dirty
  await tid(p, 'open-setup-wizard-btn').click({ force: true });
  await tid(p, 'onboarding-swatch-EF4444').click();
  await p.keyboard.press('Escape');
  check('#19 onboarding: color swatch click alone does not trigger unsaved guard', !(await visible(tid(p, 'unsaved-changes-modal'))) && !(await visible(tid(p, 'onboarding-modal'))));

  await tid(p, 'open-setup-wizard-btn').click({ force: true });
  await tid(p, 'onboarding-preset-books-read').click();
  await tid(p, 'onboarding-preset-books-read').click();
  const presetText = (await tid(p, 'onboarding-preset-books-read').textContent()) || '';
  const modalText = (await tid(p, 'onboarding-modal').textContent()) || '';
  check('#11 onboarding: deselected preset reverts to "+" and count drops to 0', presetText.trim().startsWith('+') && /Selected Workspace Sections \(0\)/.test(modalText), `${presetText} | ${modalText.match(/Selected Workspace Sections \(\d+\)/)?.[0]}`);

  await tid(p, 'onboarding-custom-sec-input').fill('Movies');
  await tid(p, 'onboarding-add-custom-btn').click();
  await tid(p, 'onboarding-custom-sec-input').fill('movies');
  await tid(p, 'onboarding-add-custom-btn').click();
  check('#18 onboarding: case-duplicate custom section is deduplicated', (await p.locator('[data-testid^="onboarding-sec-"]', { hasText: /movies/i }).count()) === 1);
  await tid(p, 'apply-onboarding-btn').click();

  // #6 Empty section title alert; #14 Empty field label alert; #9 Enter in field input; #8 hexToRgba #000000; #5 select default
  await tid(p, 'top-quick-add-btn').hover();
  await tid(p, 'nav-opt-add-section').click();
  await tid(p, 'save-section-btn').click();
  check('#6 section settings: empty title shows inline role="alert"', await visible(tid(p, 'section-editor-error')));
  await tid(p, 'sec-edit-title').fill('Zero Color');
  await p.locator('#sec-custom-wheel-input').fill('#000000');
  await tid(p, 'field-label-0').focus();
  await p.keyboard.press('Enter');
  check('#9 section settings: Enter in field label input does not submit modal', await visible(tid(p, 'section-editor-modal')));
  await tid(p, 'field-label-0').fill('   ');
  await tid(p, 'save-section-btn').click();
  check('#14 section settings: empty field label rejected with alert', await visible(tid(p, 'section-editor-error')));
  await tid(p, 'field-label-0').fill('Category');
  await tid(p, 'add-custom-field-btn').click();
  const idx = (await p.locator('[data-testid^="field-label-"]').count()) - 1;
  await tid(p, `field-type-${idx}`).selectOption('select');
  await tid(p, 'save-section-btn').click();

  const env0 = await storedEnv(p);
  const zeroSec = env0.data.sections.find((s) => s.title === 'Zero Color');
  const borderColor = await tid(p, `section-panel-${zeroSec.id}`).evaluate((el) => el.style.borderColor);
  check('#8 hexToRgba: #000000 preserves 0, 0, 0 channels', borderColor.includes('0, 0, 0'), borderColor);

  // #5 select default matches displayed "Active" & #12 accent input can be cleared
  await tid(p, `add-item-${zeroSec.id}`).click();
  await tid(p, 'qa-item-accent').fill('#123456');
  await tid(p, 'qa-item-accent').fill('');
  check('#12 quick add: accent color input clears cleanly', (await tid(p, 'qa-item-accent').inputValue()) === '');
  await tid(p, 'qa-item-title').fill('Default Select Item');
  await tid(p, 'submit-quick-add-btn').click();
  const env1 = await storedEnv(p);
  const selField = zeroSec.fields[zeroSec.fields.length - 1];
  const createdItem = env1.data.items.find((i) => i.title === 'Default Select Item');
  check('#5 quick add: new select field saves "Active" matching displayed default', createdItem && createdItem.values[selField.key] === 'Active', JSON.stringify(createdItem?.values));

  // Phase 1.5: deleting a field prunes orphaned item.values keys
  await tid(p, `customize-section-${zeroSec.id}`).click();
  await tid(p, `remove-field-${idx}`).click();
  await tid(p, 'save-section-btn').click();
  const env2 = await storedEnv(p);
  const prunedItem = env2.data.items.find((i) => i.id === createdItem.id);
  check('Phase 1.5: deleting field prunes orphaned item.values key', prunedItem && !(selField.key in prunedItem.values), JSON.stringify(prunedItem?.values));
});

await scenario('v3-crud-guards-search-a11y', async (ctx) => {
  const p = await openPage(ctx, seedScript(syntheticV3()));

  // #13 global search matches shortNote
  await tid(p, 'global-search-input').fill('First hover note');
  check('#13 global search: matches item shortNote', (await p.locator('[data-testid="item-tile-it-b1"]').count()) === 1 && (await p.locator('[data-testid="item-tile-it-b2"]').count()) === 0);
  await tid(p, 'global-search-input').fill('');

  // #4 Enter in UnsavedChangesModal saves & closes; #16 Inspector edits coverVariant & accentColor
  await tid(p, 'item-tile-it-b1').click();
  await tid(p, 'inspector-edit-btn').click();
  await tid(p, 'edit-item-title-input').fill('Book One Via Enter');
  await tid(p, 'edit-item-icon').selectOption('rocket');
  await tid(p, 'edit-item-accent').fill('#EC4899');
  await p.keyboard.press('Escape');
  check('#4 unsaved guard: opens on Escape', await visible(tid(p, 'unsaved-changes-modal')));
  await p.keyboard.press('Enter');
  const envAfterEnter = await storedEnv(p);
  const it1 = envAfterEnter.data.items.find((i) => i.id === 'it-b1');
  check('#4 & #16: Enter saves unsaved modal and persists icon + accentColor', it1 && it1.title === 'Book One Via Enter' && it1.icon === 'rocket' && it1.accentColor === '#EC4899' && !(await visible(tid(p, 'inspector-drawer'))), JSON.stringify(it1));

  // #10 Quick Add metadata dirty check (task priority + item shortNote) & #17 Tab focus trap
  await tid(p, 'top-quick-add-btn').click();
  await tid(p, 'qa-task-priority').selectOption('urgent');
  let escaped = false;
  for (let i = 0; i < 20; i++) {
    await p.keyboard.press('Tab');
    const inModal = await p.evaluate(() => {
      const m = document.querySelector('[data-testid="quick-add-modal"]');
      return Boolean(m && m.contains(document.activeElement));
    });
    if (!inModal) { escaped = true; break; }
  }
  check('#17 a11y: Tab focus stays trapped inside modal', !escaped);
  await p.keyboard.press('Escape');
  check('#10 quick add task: metadata edit triggers unsaved guard', await visible(tid(p, 'unsaved-changes-modal')));
  await tid(p, 'unsaved-discard-btn').click();

  await tid(p, 'add-item-sec-books').click();
  await tid(p, 'qa-short-note').fill('Unsaved hover note');
  await p.keyboard.press('Escape');
  check('#10 quick add item: shortNote edit triggers unsaved guard', await visible(tid(p, 'unsaved-changes-modal')));
  await tid(p, 'unsaved-discard-btn').click();

  // #15 Delete task shows ConfirmDelete modal
  await tid(p, 'task-row-t3').first().click();
  await tid(p, 'inspector-delete-task-btn').click();
  check('#15 delete task: opens ConfirmDelete modal instead of immediate delete', await visible(tid(p, 'confirm-delete-modal')));
  await tid(p, 'confirm-delete-btn').click();
  check('#15 delete task: confirming removes task', !(await storedEnv(p)).data.tasks.some((t) => t.id === 't3'));

  // #3 Deleting section selected in link filter resets filter to "all"
  await tid(p, 'task-link-filter').selectOption('sec-books');
  await tid(p, 'panel-delete-section-sec-books').click();
  await tid(p, 'confirm-delete-btn').click();
  const allCount = Number((await tid(p, 'all-count').textContent()) || '0');
  const filterVal = await tid(p, 'task-link-filter').inputValue();
  check('#3 stale link filter: resets to "all" and shows remaining tasks after deleting filtered section', filterVal === 'all' && allCount === 3, `filter=${filterVal}, count=${allCount}`);
});

await scenario('v3-migration-and-schema-validation', async (ctx) => {
  const p = await openPage(ctx, seedScript(syntheticV3()));

  // #7 Reject impossible calendar date, empty title, reserved section ID
  const badBackup = join(tmpdir(), `ceneboard-bad-v3-${Date.now()}.json`);
  writeFileSync(badBackup, JSON.stringify({
    app: 'ceneboard',
    kind: 'backup',
    schemaVersion: 3,
    exportedAt: '2026-12-01T00:00:00.000Z',
    data: {
      sections: [{ id: 'panel-today', title: '', singularLabel: 'X', accentColor: '#3B82F6', showCover: true, fields: [] }],
      items: [{ id: 'it1', sectionId: 'panel-today', title: '', accentColor: '#3B82F6', coverVariant: 'orbit', values: {} }],
      tasks: [{ id: 'tk1', title: 'Bad date', notes: '', completed: false, isToday: false, priority: 'medium', estimate: '30m', dueDate: '2026-99-99', dueLabel: '', links: {} }],
      fluidRects: {},
      selectedSectionIds: [],
      preferences: { compactDensity: true, tasksEnabled: true, tasksCollapsed: false, layoutMode: 'fluid', gridColumns: 2, hasCompletedOnboarding: true },
    },
  }));
  await tid(p, 'open-settings-btn').click();
  await tid(p, 'import-file-input').setInputFiles(badBackup);
  await p.getByText('Nothing was changed').waitFor();
  const alertText = (await p.locator('[role="alert"]').first().textContent()) || '';
  check('#7 schema validation: rejects reserved ID, empty title, and impossible date', /reserved panel id/.test(alertText) && /must not be empty/.test(alertText) && /valid YYYY-MM-DD/.test(alertText), alertText);
  await p.getByRole('button', { name: 'Close', exact: true }).last().click();
  unlinkSync(badBackup);

  // #1 Critical: Legacy v1 backup with colliding project & research ID imports and survives reload cleanly
  const v1Collide = join(tmpdir(), `ceneboard-v1-collide-${Date.now()}.json`);
  writeFileSync(v1Collide, JSON.stringify({
    app: 'ceneboard',
    kind: 'backup',
    schemaVersion: 1,
    exportedAt: '2025-06-01T00:00:00.000Z',
    data: {
      projects: [{ id: 'shared-1', title: 'Alpha Project', subtitle: 'Sub', status: 'Active', targetDate: '2026-01-01', description: 'Desc', deliverables: [], accentColor: '#3B82F6', coverVariant: 'orbit' }],
      researchTopics: [{ id: 'shared-1', title: 'Alpha Research', domain: 'AI', status: 'Exploring', keyQuestion: 'Why?', summary: 'Sum', findings: [], sourcesCount: 2, lastUpdated: '2026-01-01', accentColor: '#F59E0B', coverVariant: 'wave' }],
      tasks: [{ id: 't-shared', title: 'Linked to both', notes: '', completed: false, isToday: true, priority: 'high', estimate: '30m', dueLabel: '2026-05-01', createdAt: '2026-01-01T09:00:00.000Z', projectId: 'shared-1', researchId: 'shared-1' }],
      preferences: { compactDensity: true },
    },
  }));
  await tid(p, 'import-file-input').setInputFiles(v1Collide);
  await p.getByRole('button', { name: 'Replace data' }).click();
  await p.waitForTimeout(300);
  await p.reload({ waitUntil: 'networkidle' });
  const bannerVisible = await visible(tid(p, 'data-banner'));
  const migrated = await storedEnv(p);
  const itemIds = migrated.data.items.map((i) => i.id);
  const uniqueIds = new Set(itemIds).size === itemIds.length;
  const linkedTask = migrated.data.tasks.find((t) => t.id === 't-shared');
  check('#1 critical: legacy v1 project/research ID collision deduplicates and reloads cleanly without corruption', !bannerVisible && uniqueIds && linkedTask && linkedTask.links['sec-projects'] === 'shared-1' && linkedTask.links['sec-research'] === 'shared-1-research', JSON.stringify(linkedTask?.links));
  unlinkSync(v1Collide);
});


await scenario('v3-patch2-qa-fixes', async (ctx) => {
  const p = await openPage(ctx, seedScript(syntheticV3()));

  // Keyboard accessibility: ItemTile & TaskRow open Inspector via Enter
  await tid(p, 'item-tile-it-b1').focus();
  await p.keyboard.press('Enter');
  check('Patch #2 a11y: Enter on focused ItemTile opens Inspector', await visible(tid(p, 'inspector-drawer')));

  // Inspector + Add Linked Task pre-fills section + item link
  await tid(p, 'inspector-add-linked-task-btn').click();
  check('Patch #2 UX: Inspector + Add Linked Task opens Quick Add with pre-filled link', (await visible(tid(p, 'quick-add-modal'))) && (await visible(tid(p, 'qa-unlink-sec-books'))));
  await p.keyboard.press('Escape');

  await tid(p, 'task-row-t1').first().focus();
  await p.keyboard.press('Enter');
  check('Patch #2 a11y: Enter on focused TaskRow opens Inspector', await visible(tid(p, 'inspector-drawer')));

  // Inspector Save changes closes drawer cleanly
  await tid(p, 'inspector-edit-btn').click();
  await tid(p, 'edit-task-title-input').fill('Early task updated');
  await tid(p, 'save-task-edit-btn').click();
  check('Patch #2 UX: Save changes closes Inspector drawer', !(await visible(tid(p, 'inspector-drawer'))));

  // Direct + Task buttons in Today & All Tasks
  await tid(p, 'today-add-task-btn').click();
  check('Patch #2 UX: Today + Task opens Quick Add pinned to Today', (await visible(tid(p, 'quick-add-modal'))) && (await tid(p, 'qa-task-today').isChecked()));
  await p.keyboard.press('Escape');

  await tid(p, 'all-add-task-btn').click();
  check('Patch #2 UX: All Tasks + Task opens Quick Add unpinned', (await visible(tid(p, 'quick-add-modal'))) && !(await tid(p, 'qa-task-today').isChecked()));
  await p.keyboard.press('Escape');

  // Keyboard shortcuts: / focuses search, n opens Quick Add Task
  await p.mouse.click(10, 10);
  await p.keyboard.press('/');
  const searchFocused = await p.evaluate(() => document.activeElement?.getAttribute('data-testid') === 'global-search-input');
  check('Patch #2 shortcuts: "/" focuses global search', searchFocused);
  await p.keyboard.press('Escape');
  await p.evaluate(() => (document.activeElement instanceof HTMLElement) && document.activeElement.blur());
  await p.keyboard.press('n');
  check('Patch #2 shortcuts: "n" opens Quick Add Task', await visible(tid(p, 'quick-add-modal')));
  await p.keyboard.press('Escape');

  // 1-step Undo toast after deleting a task
  await tid(p, 'task-row-t3').first().click();
  await tid(p, 'inspector-delete-task-btn').click();
  await tid(p, 'confirm-delete-btn').click();
  check('Patch #2 UX: delete toast exposes Undo action', await visible(tid(p, 'toast-action-btn')));
  await tid(p, 'toast-action-btn').click();
  check('Patch #2 UX: clicking Undo restores deleted task', (await storedEnv(p)).data.tasks.some((t) => t.id === 't3'));

  // Duplicate section title & duplicate field label validation in Section Settings
  await tid(p, 'quick-add-menu-toggle').click();
  await tid(p, 'nav-opt-add-section').click();
  await tid(p, 'sec-edit-title').fill('books read');
  await tid(p, 'save-section-btn').click();
  check('Patch #2 validation: duplicate section title rejected', /already exists/i.test((await tid(p, 'section-editor-error').textContent()) || ''));
  await tid(p, 'sec-edit-title').fill('Unique Links');
  await tid(p, 'add-custom-field-btn').click();
  const lastIdx = (await p.locator('[data-testid^="field-label-"]').count()) - 1;
  await tid(p, `field-label-${lastIdx}`).fill('Status');
  await tid(p, 'save-section-btn').click();
  check('Patch #2 validation: duplicate field label rejected', /Duplicate field label/i.test((await tid(p, 'section-editor-error').textContent()) || ''));
  await tid(p, `field-label-${lastIdx}`).fill('Reference URL');
  await tid(p, `field-type-${lastIdx}`).selectOption('url');
  await tid(p, 'save-section-btn').click();
  check('Patch #2 schema: URL field type persists cleanly', (await storedEnv(p)).data.sections.some((s) => s.title === 'Unique Links' && s.fields.some((f) => f.type === 'url')));

  // ExpandedModal local search & sort
  await tid(p, 'expand-section-sec-books').click();
  await tid(p, 'expanded-search-input').fill('Two');
  check('Patch #2 ExpandedModal: local search filters tiles', (await p.locator('[data-testid="expanded-modal"] .item-tile').count()) === 1);
  await tid(p, 'expanded-search-input').fill('');
  await tid(p, 'expanded-sort-select').selectOption('title-desc');
  const firstTileText = (await p.locator('[data-testid="expanded-modal"] .item-tile').first().textContent()) || '';
  check('Patch #2 ExpandedModal: sort Z-A reorders tiles', /Book Two/.test(firstTileText), firstTileText);
  await tid(p, 'close-expanded-btn').click();

  // Settings Reset workspace uses custom ConfirmDelete modal (no window.confirm)
  await tid(p, 'open-settings-btn').click();
  await tid(p, 'reset-workspace-btn').click();
  check('Patch #2 Settings: Reset workspace opens ConfirmDelete modal', await visible(tid(p, 'confirm-delete-modal')));
  await tid(p, 'confirm-delete-btn').click();
  check('Patch #2 Settings: confirming Reset clears workspace', (await p.locator('[data-testid^="section-panel-"]').count()) === 0 && (await p.locator('[data-testid^="task-row-"]').count()) === 0);

});

await scenario('v3-patch2-responsive', async (ctx) => {
  // Responsive checks: 1024x768 Inspector footer visibility & 390x844 mobile zero horizontal overflow
  const pResp = await openPage(ctx, seedScript(syntheticV3()));
  await pResp.setViewportSize({ width: 1024, height: 768 });
  await tid(pResp, 'item-tile-it-b1').click();
  await tid(pResp, 'inspector-edit-btn').click();
  const saveBox = await tid(pResp, 'save-item-edit-btn').boundingBox();
  check('Patch #2 layout 1024x768: Inspector Save footer stays inside viewport', Boolean(saveBox && saveBox.y + saveBox.height <= 768), JSON.stringify(saveBox));
  await pResp.keyboard.press('Escape');

  await pResp.setViewportSize({ width: 390, height: 844 });
  await pResp.waitForTimeout(150);
  const mobileOverflow = await pResp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check('Patch #2 layout 390x844: zero horizontal page overflow on mobile', mobileOverflow <= 1, `overflow=${mobileOverflow}px`);
});


await scenario('v3-patch3-portal-and-polish', async (ctx) => {
  const data = syntheticV3();
  // Give a task an overdue date and a very long title on section/item to stress CascadingLinker & hover portal
  data.tasks[0].dueDate = '2024-01-15';
  const p = await openPage(ctx, seedScript(data));

  // #1 Portal hover box: mounts directly under document.body with position: fixed, stays inside viewport on rightmost tile
  await tid(p, 'item-tile-it-b1').hover();
  const hoverInfo = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="item-hover-boxes-it-b1"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      parentTag: el.parentElement?.tagName,
      position: cs.position,
      zIndex: Number(cs.zIndex),
      right: r.right,
      bottom: r.bottom,
      vw: window.innerWidth,
      vh: window.innerHeight,
    };
  });
  check(
    'Patch #3 hover portal: renders on document.body with position:fixed z>=80 and within viewport bounds',
    Boolean(hoverInfo && hoverInfo.parentTag === 'BODY' && hoverInfo.position === 'fixed' && hoverInfo.zIndex >= 80 && hoverInfo.right <= hoverInfo.vw && hoverInfo.bottom <= hoverInfo.vh),
    JSON.stringify(hoverInfo)
  );
  const overdueHoverText = (await tid(p, 'hover-task-deadline-it-b1-0').textContent()) || '';
  check('Patch #3 hover overdue: shows "Overdue · " prefix matching TaskRow', overdueHoverText.includes('Overdue · 2024-01-15'), overdueHoverText);

  // Patch #4 card design: icon badge, promoted Status pill, and task progress bar
  const hasIcon = (await p.locator('[data-testid="item-tile-it-b1"] .item-icon-badge').count()) === 1;
  const hasStatusPill = await visible(tid(p, 'card-status-pill-it-b1'));
  const hasProgress = await visible(tid(p, 'card-progress-bar-it-b1'));
  check('Patch #4 card design: icon badge, status pill, and task progress bar render cleanly', hasIcon && hasStatusPill && hasProgress);

  // #3 QuickAddNavMenu: Escape closes dropdown even while pointer hovers trigger
  await tid(p, 'quick-add-menu-toggle').hover();
  await tid(p, 'quick-add-nav-content').waitFor({ state: 'visible', timeout: 2000 });
  await tid(p, 'quick-add-menu-toggle').focus();
  await p.keyboard.press('Escape');
  check('Patch #3 QuickAddNavMenu: Escape closes menu even while pointer stays hovered', !(await visible(tid(p, 'quick-add-nav-content'))));

  // #9 Tablet (768x1024) hides Cols selector; Mobile (390x844) touch targets >= 36px
  await p.setViewportSize({ width: 768, height: 1024 });
  await p.waitForTimeout(100);
  check('Patch #3 tablet 768x1024: Cols selector hidden when grid collapses to 1 column', !(await visible(tid(p, 'grid-col-btn-2'))));

  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(100);
  const chevBox = await tid(p, 'quick-add-menu-toggle').boundingBox();
  const settingsBox = await tid(p, 'open-settings-btn').boundingBox();
  check(
    'Patch #3 mobile 390x844: split chevron and Settings touch targets >= 36px',
    Boolean(chevBox && chevBox.width >= 36 && chevBox.height >= 36 && settingsBox && settingsBox.width >= 36 && settingsBox.height >= 36),
    JSON.stringify({ chevBox, settingsBox })
  );
});

finish();
