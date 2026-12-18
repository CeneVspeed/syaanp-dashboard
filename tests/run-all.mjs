// Runs every browser test against the production build on http://localhost:5173.
// If nothing is listening there yet, it builds the app and starts `vite preview` itself,
// then stops it afterwards. Tests use isolated temporary browser profiles only.
//
//   npm run test:e2e
//   SAVE_RESULTS=1 npm run test:e2e   (also writes verification/*.txt|json and screenshots)
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const URL = process.env.URL || 'http://localhost:5173';
const save = !!process.env.SAVE_RESULTS;
const verif = join(root, 'verification');
const shots = join(verif, 'screenshots');
const isWin = process.platform === 'win32';

async function reachable() {
  try { return (await fetch(URL)).ok; } catch { return false; }
}

let server = null;
if (!(await reachable())) {
  console.log('No server on ' + URL + ' — building and starting a preview server…');
  const build = spawnSync(isWin ? 'npm.cmd' : 'npm', ['run', 'build'], { cwd: root, stdio: 'inherit', shell: isWin });
  if (build.status !== 0) process.exit(build.status ?? 1);
  server = spawn(isWin ? 'npx.cmd' : 'npx', ['vite', 'preview'], { cwd: root, stdio: 'ignore', shell: isWin });
  for (let i = 0; i < 60 && !(await reachable()); i++) await new Promise((r) => setTimeout(r, 500));
  if (!(await reachable())) { console.error('Preview server did not start on ' + URL); server.kill(); process.exit(1); }
}

if (save) mkdirSync(shots, { recursive: true });
const suites = [
  { file: 'workspace.mjs', out: 'workspace-results.txt', env: save ? { SHOTS_DIR: shots } : {} },
  { file: 'persistence.mjs', out: 'persistence-results.txt', env: save ? { SHOTS_DIR: shots } : {} },
  { file: 'v3-regressions.mjs', out: 'v3-regressions-results.txt', env: save ? { SHOTS_DIR: shots } : {} },
];

let failed = 0;
for (const s of suites) {
  console.log('\n=== ' + s.file + ' ===');
  const r = spawnSync(process.execPath, [join(root, 'tests', s.file)], {
    cwd: root, encoding: 'utf8', env: { ...process.env, URL, ...s.env },
  });
  const text = (r.stdout || '') + (r.stderr || '');
  process.stdout.write(text);
  const fails = (text.match(/^FAIL /gm) || []).length;
  if (r.status !== 0 || fails > 0) failed++;
  if (save) writeFileSync(join(verif, s.out), text);
}

if (server) server.kill();
console.log(failed ? `\n${failed} test suite(s) FAILED` : '\nAll test suites passed');
process.exitCode = failed ? 1 : 0;
