// Shared helpers for the browser tests. Every scenario uses its own throwaway profile
// and synthetic data, so a real browser profile is never touched.
import { chromium } from 'playwright';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const URL = process.env.URL || 'http://localhost:5173';
export const KEY = 'ceneboard/workspace';
export const FIX = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');
export const SHOTS = process.env.SHOTS_DIR || null;

const results = [];
export const consoleErrors = [];
const profiles = [];
export const check = (name, cond, detail = '') => results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);

export function newProfileDir() {
  const d = mkdtempSync(join(tmpdir(), 'ceneboard-test-profile-'));
  profiles.push(d);
  return d;
}
export const openProfile = (dir, viewport = { width: 1440, height: 900 }) =>
  chromium.launchPersistentContext(dir, { viewport, acceptDownloads: true });

export async function openPage(ctx, init) {
  const p = ctx.pages()[0] && !ctx.pages()[0].url().startsWith('http') ? ctx.pages()[0] : await ctx.newPage();
  p.on('pageerror', (e) => consoleErrors.push('pageerror ' + e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  p.on('dialog', (d) => d.accept());
  p.setDefaultTimeout(8000);
  if (init) await p.addInitScript(init);
  await p.goto(URL, { waitUntil: 'networkidle' });
  return p;
}

export const tid = (p, id) => p.getByTestId(id);
export const stored = (p) => p.evaluate((k) => localStorage.getItem(k), KEY);
export const storedEnv = async (p) => JSON.parse(await stored(p));

/** A synthetic version-3 workspace used as a starting point by several scenarios. */
export function syntheticV3() {
  const fields = (extra = []) => [
    { id: 'f1', key: 'author', label: 'Author', type: 'text', showOnCard: true },
    { id: 'f2', key: 'status', label: 'Status', type: 'select', options: ['Read', 'Reading'], showOnCard: true },
    { id: 'f3', key: 'notes', label: 'Notes', type: 'textarea', showOnCard: false },
    ...extra,
  ];
  return {
    sections: [
      { id: 'sec-books', title: 'Books Read', singularLabel: 'Book', accentColor: '#3B82F6', showCover: true, fields: fields() },
      { id: 'sec-pcs', title: 'PCs Built', singularLabel: 'PC Build', accentColor: '#10B981', showCover: true, fields: fields() },
      { id: 'sec-rs', title: 'Research', singularLabel: 'Topic', accentColor: '#8B5CF6', showCover: false, fields: fields() },
    ],
    items: [
      { id: 'it-b1', sectionId: 'sec-books', title: 'Synthetic Book One', accentColor: '#3B82F6', coverVariant: 'orbit', shortNote: 'First hover note', values: { author: 'A. Writer', status: 'Read', notes: 'Main note one' } },
      { id: 'it-b2', sectionId: 'sec-books', title: 'Synthetic Book Two', accentColor: '#3B82F6', coverVariant: 'wave', shortNote: '', values: { author: 'B. Writer', status: 'Reading', notes: 'Main note two' } },
      { id: 'it-p1', sectionId: 'sec-pcs', title: 'Synthetic Rig', accentColor: '#10B981', coverVariant: 'prism', shortNote: 'Rig note', values: { author: 'Me', status: 'Read', notes: '' } },
    ],
    tasks: [
      { id: 't1', title: 'Late task', notes: 'n1', completed: false, isToday: true, priority: 'urgent', estimate: '30m', dueDate: '2026-11-03', dueLabel: '2026-11-03', links: { 'sec-books': 'it-b1' } },
      { id: 't2', title: 'Early task', notes: 'n2', completed: false, isToday: true, priority: 'high', estimate: '1h', dueDate: '2026-11-01', dueLabel: '2026-11-01', links: { 'sec-books': 'it-b1' } },
      { id: 't3', title: 'No date task', notes: 'n3', completed: true, isToday: false, priority: 'low', estimate: '45m', dueDate: '', dueLabel: 'No deadline', links: {} },
      { id: 't4', title: 'Rig task', notes: 'n4', completed: false, isToday: false, priority: 'medium', estimate: '2h', dueDate: '2026-12-01', dueLabel: '2026-12-01', links: { 'sec-pcs': 'it-p1' } },
    ],
    fluidRects: {},
    selectedSectionIds: [],
    preferences: { compactDensity: true, tasksEnabled: true, tasksCollapsed: false, layoutMode: 'fluid', gridColumns: 2, hasCompletedOnboarding: true },
  };
}

/** Init script that stores `data` once (only when nothing is stored yet). */
export function seedScript(data) {
  const env = { app: 'ceneboard', schemaVersion: 3, revision: 1, savedAt: new Date().toISOString(), data };
  return `if (!localStorage.getItem(${JSON.stringify(KEY)})) localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(JSON.stringify(env))});`;
}

export async function scenario(name, fn) {
  const dir = newProfileDir();
  let ctx;
  try {
    ctx = await openProfile(dir);
    await fn(ctx);
  } catch (e) {
    check(name + ' (scenario crashed)', false, String(e.message || e).split('\n').slice(0,2).join(' ') + ' @ ' + String(e.stack).split('\n').find((l) => l.includes('.mjs')));
  } finally {
    if (ctx) await ctx.close().catch(() => undefined);
  }
}

export function finish() {
  const errs = consoleErrors.filter((e) => !/Failed to load resource|ERR_|fonts\.g/.test(e));
  check('no unexpected console errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  console.log(results.join('\n'));
  profiles.forEach((d) => rmSync(d, { recursive: true, force: true }));
  const failed = results.filter((r) => r.startsWith('FAIL')).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exitCode = failed ? 1 : 0;
}
