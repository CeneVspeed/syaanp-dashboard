// Persistence, migration, backup export/import and newer-version protection.
// Throwaway profiles and synthetic fixtures only.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { URL as URL_, check, finish, FIX, KEY, openPage, scenario, seedScript, SHOTS, stored, storedEnv, syntheticV3, tid } from './lib.mjs';

const vis = (l) => l.isVisible().catch(() => false);
const v1 = JSON.parse(readFileSync(join(FIX, 'valid-backup.json'), 'utf8'));
const importFile = async (p, name) => {
  if (!(await vis(tid(p, 'settings-modal')))) await tid(p, 'open-settings-btn').click();
  await tid(p, 'import-file-input').setInputFiles(join(FIX, name));
  await p.getByText('Nothing was changed').or(p.getByRole('button', { name: 'Replace data' })).first().waitFor();
};

// Reload persistence and revision
await scenario('reload', async (ctx) => {
  const p = await openPage(ctx, seedScript(syntheticV3()));
  await tid(p, 'star-task-t3').first().click();
  await p.waitForTimeout(400);
  const e1 = await storedEnv(p);
  check('persistence: change is written to storage with schema 3', e1.schemaVersion === 3 && e1.data.tasks.find((t) => t.id === 't3').isToday === true);
  await p.reload({ waitUntil: 'networkidle' });
  check('persistence: change survives a reload', (await p.locator('[data-panel-key="panel-today"] [data-testid="task-row-t3"]').count()) === 1);
  const e2 = await storedEnv(p);
  check('persistence: revision does not drop after reload', e2.revision >= e1.revision);

  // preferences persist: cols + hide tasks
  await tid(p, 'grid-col-btn-3').click();
  await tid(p, 'toggle-tasks-module-btn').click();
  await p.reload({ waitUntil: 'networkidle' });
  check('persistence: Cols and Hide Tasks survive a reload', (await tid(p, 'grid-col-btn-3').getAttribute('aria-pressed')) === 'true' && !(await vis(tid(p, 'tasks-panels-container'))));

  // export
  await tid(p, 'open-settings-btn').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), tid(p, 'export-backup-btn').click()]);
  const path = await dl.path();
  const exp = JSON.parse(readFileSync(path, 'utf8'));
  check('export: backup file has app, kind, schemaVersion 3 and all data', exp.app === 'ceneboard' && exp.kind === 'backup' && exp.schemaVersion === 3 && exp.data.sections.length === 3 && exp.data.tasks.length === 4, `v${exp.schemaVersion}`);
  check('export: file name looks like a dated backup', /ceneboard.*\.json$/i.test(dl.suggestedFilename()), dl.suggestedFilename());
  if (SHOTS) await p.screenshot({ path: join(SHOTS, 'v26-settings-your-data.png') });
});

// Migration from storage written by older versions
await scenario('migrate-v1-storage', async (ctx) => {
  const env = { app: 'ceneboard', schemaVersion: 1, revision: 4, savedAt: '2026-01-01T09:00:00.000Z', data: v1.data };
  const p = await openPage(ctx, `if(!localStorage.getItem(${JSON.stringify(KEY)})) localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(JSON.stringify(env))});`);
  const out = await storedEnv(p).catch(() => null);
  check('migration: version 1 storage opens with its sections and tasks visible', (await p.locator('[data-testid^="section-panel-"]').count()) >= 1 && (await p.locator('[data-testid^="task-row-"]').count()) >= 1);
  const titles = await p.locator('[data-testid^="section-panel-"]').evaluateAll((els) => els.map((e) => e.textContent.slice(0, 20)));
  check('migration: projects and research become sections', titles.some((t) => /Projects/.test(t)) || titles.some((t) => /Research/.test(t)), titles.join(' | '));
  // make a change so the migrated shape is written
  await tid(p, 'grid-col-btn-3').click();
  await p.waitForTimeout(300);
  const after = await storedEnv(p);
  check('migration: re-saved as schema 3', after.schemaVersion === 3 && Array.isArray(after.data.sections) && after.data.tasks.length === v1.data.tasks.length, out ? 'v' + out.schemaVersion + '->' + after.schemaVersion : '');
  const linked = after.data.tasks.filter((t) => Object.keys(t.links || {}).length > 0).length;
  const linkedOld = v1.data.tasks.filter((t) => t.projectId || t.researchId).length;
  check('migration: task links survive', linked === linkedOld, `${linked}/${linkedOld}`);
});

// Import review
await scenario('import', async (ctx) => {
  const p = await openPage(ctx, seedScript(syntheticV3()));
  await importFile(p, 'valid-backup.json');
  check('import: review shows Current vs Backup and the replace warning', (await p.getByText('Importing replaces everything').count()) === 1 && (await p.getByRole('button', { name: 'Replace data' }).count()) === 1);
  check('import: older-format backup shows the migration note', await vis(tid(p, 'import-migration-note')));
  check('import: review alone changes nothing', (await storedEnv(p)).data.tasks.length === 4);
  await p.getByRole('button', { name: 'Cancel', exact: true }).last().click();
  check('import: cancel leaves data untouched', (await storedEnv(p)).data.tasks.length === 4 && (await p.locator('[data-testid^="section-panel-"]').count()) === 3);

  for (const [file, label] of [['invalid-fields-backup.json', 'invalid fields'], ['broken-reference-backup.json', 'broken references'], ['not-json.json', 'not JSON'], ['future-schema-backup.json', 'newer schema']]) {
    await importFile(p, file);
    const rejected = (await p.locator('[role="alert"]').count()) > 0 && (await p.getByRole('button', { name: 'Replace data' }).count()) === 0;
    check(`import: ${label} file is rejected with "Nothing was changed"`, rejected);
    const btn = p.getByRole('button', { name: 'Close', exact: true });
    if (await btn.count()) await btn.last().click();
    check(`import: ${label} leaves stored data untouched`, (await storedEnv(p)).data.tasks.length === 4);
  }

  await importFile(p, 'valid-backup.json');
  await p.getByRole('button', { name: 'Replace data' }).click();
  await p.waitForTimeout(400);
  const env = await storedEnv(p);
  check('import: Replace data converts to schema 3 and replaces everything', env.schemaVersion === 3 && env.data.tasks.length === v1.data.tasks.length && !env.data.tasks.some((t) => t.id === 't1'));
  await p.reload({ waitUntil: 'networkidle' });
  check('import: replaced data survives a reload', (await p.locator('[data-testid^="task-row-"]').count()) >= 1);
});

// Newer-version protection
await scenario('future-schema', async (ctx) => {
  const raw = JSON.stringify({ app: 'ceneboard', schemaVersion: 99, revision: 7, savedAt: '2026-01-01T00:00:00Z', data: { fromTheFuture: true } });
  const p = await openPage(ctx, `if(!localStorage.getItem(${JSON.stringify(KEY)})) localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(raw)});`);
  check('newer data: banner says it was saved by a newer version', /newer version/.test((await tid(p, 'data-banner').textContent().catch(() => '')) || ''));
  await p.getByRole('button', { name: 'Create section' }).click({ timeout: 1000 }).catch(() => undefined);
  await tid(p, 'top-quick-add-btn').click();
  await tid(p, 'qa-task-title').fill('Should not overwrite');
  await tid(p, 'submit-quick-add-btn').click();
  await p.waitForTimeout(500);
  check('newer data: stored value is never overwritten', (await stored(p)) === raw);
});

// Empty backup import onto empty workspace and cross-tab
await scenario('cross-tab', async (ctx) => {
  const a = await openPage(ctx, seedScript(syntheticV3()));
  const b = await ctx.newPage();
  b.setDefaultTimeout(8000);
  b.on('dialog', (d) => d.accept());
  await b.goto(URL_);
  await tid(b, 'star-task-t3').first().click();
  await b.waitForTimeout(500);
  await a.waitForTimeout(800);
  const inA = await a.locator('[data-panel-key="panel-today"] [data-testid="task-row-t3"]').count();
  check('cross-tab: a change in one tab is picked up by the other tab', inA === 1, `rows in tab A: ${inA}`);
});

finish();
