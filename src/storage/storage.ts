import {
  OLDEST_SUPPORTED_VERSION,
  SCHEMA_VERSION,
  toPersistable,
  validateWorkspaceData,
  type WorkspaceData,
} from './schema';

/**
 * Browser localStorage persistence for the dashboard.
 *
 * Stored value (JSON):
 *   { app, schemaVersion, revision, savedAt, data: WorkspaceData }
 *
 * localStorage lives inside one browser profile for one exact origin
 * (e.g. http://localhost:5173). It is not a backup, is not encrypted,
 * and does not sync between browsers or devices.
 */

export const STORAGE_KEY = 'ceneboard/workspace';
const META_KEY = 'ceneboard/meta';
export const APP_ID = 'ceneboard';

interface StoredEnvelope {
  app: typeof APP_ID;
  schemaVersion: number;
  revision: number;
  savedAt: string;
  data: WorkspaceData;
}

/** How the app is currently allowed to use browser storage. */
export type PersistMode = 'active' | 'conflict' | 'blocked' | 'unavailable';

export type LoadResult =
  | { kind: 'none' }
  | { kind: 'loaded'; data: WorkspaceData; revision: number; savedAt: string }
  | { kind: 'unavailable'; message: string }
  | { kind: 'corrupt'; raw: string; reasons: string[] }
  | { kind: 'unsupported'; raw: string; version: unknown };

export type SaveResult =
  | { ok: true; revision: number; savedAt: string }
  | { ok: false; kind: 'conflict' | 'quota' | 'unavailable'; message: string };

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isSupportedVersion = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= OLDEST_SUPPORTED_VERSION && v <= SCHEMA_VERSION;

function getStorage(): Storage {
  // Accessing localStorage can itself throw (privacy modes, disabled storage).
  const s = window.localStorage;
  if (!s) throw new Error('localStorage is not available in this browser.');
  return s;
}

const describeError = (e: unknown) => (e instanceof Error ? e.message : String(e));

function isQuotaError(e: unknown): boolean {
  if (!(e instanceof DOMException)) return false;
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014
  );
}

/** Interprets a raw stored string. Exported for tests and recovery tooling. */
export function interpretStored(raw: string): LoadResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (e) {
    return { kind: 'corrupt', raw, reasons: [`Saved data is not valid JSON (${describeError(e)}).`] };
  }
  if (!isRecord(parsed) || parsed.app !== APP_ID) {
    return { kind: 'corrupt', raw, reasons: ['Saved data is not in the dashboard format.'] };
  }
  const version = parsed.schemaVersion;
  if (typeof version === 'number' && version > SCHEMA_VERSION) {
    return { kind: 'unsupported', raw, version };
  }
  if (!isSupportedVersion(version)) {
    return {
      kind: 'corrupt',
      raw,
      reasons: [`Unrecognised schema version: ${JSON.stringify(version)}.`],
    };
  }
  // Older versions are migrated in memory. Storage is only rewritten on the next real change.
  const result = validateWorkspaceData(parsed.data, version);
  if (!result.ok) return { kind: 'corrupt', raw, reasons: result.errors };
  const revision = typeof parsed.revision === 'number' ? parsed.revision : 0;
  const savedAt = typeof parsed.savedAt === 'string' ? parsed.savedAt : '';
  return { kind: 'loaded', data: result.data, revision, savedAt };
}

export function loadSaved(): LoadResult {
  let raw: string | null;
  try {
    raw = getStorage().getItem(STORAGE_KEY);
  } catch (e) {
    return { kind: 'unavailable', message: describeError(e) };
  }
  if (raw === null) return { kind: 'none' };
  return interpretStored(raw);
}

/** Returns the raw stored string, or null if nothing is stored / storage is unavailable. */
export function readRaw(): string | null {
  try {
    return getStorage().getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * Revision currently in storage (0 if nothing stored, null if unreadable).
 * Fast-paths via the tiny companion META_KEY when its fingerprint matches the
 * main blob, avoiding a full-workspace JSON.parse on every save.
 */
function currentStoredRevision(): number | null {
  const raw = readRaw();
  if (raw === null) return 0;
  try {
    const metaRaw = getStorage().getItem(META_KEY);
    if (metaRaw) {
      const meta: unknown = JSON.parse(metaRaw);
      if (
        isRecord(meta) &&
        typeof meta.revision === 'number' &&
        meta.len === raw.length &&
        meta.head === raw.slice(0, 120)
      ) {
        return meta.revision;
      }
    }
  } catch {
    /* fall through to full parse */
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (isRecord(parsed) && parsed.app === APP_ID && typeof parsed.revision === 'number') {
      return parsed.revision;
    }
  } catch {
    /* fall through */
  }
  return null;
}

function write(data: WorkspaceData, revision: number): SaveResult {
  const savedAt = new Date().toISOString();
  const envelope: StoredEnvelope = {
    app: APP_ID,
    schemaVersion: SCHEMA_VERSION,
    revision,
    savedAt,
    data: toPersistable(data),
  };
  try {
    const serialized = JSON.stringify(envelope);
    const storage = getStorage();
    storage.setItem(STORAGE_KEY, serialized);
    try {
      storage.setItem(META_KEY, JSON.stringify({ revision, len: serialized.length, head: serialized.slice(0, 120) }));
    } catch {
      /* meta key is an optimization only; never fail a save over it */
    }
    return { ok: true, revision, savedAt };
  } catch (e) {
    if (isQuotaError(e)) {
      return {
        ok: false,
        kind: 'quota',
        message: 'The browser storage limit for this site has been reached.',
      };
    }
    return { ok: false, kind: 'unavailable', message: describeError(e) };
  }
}

/**
 * Saves only if storage still holds `expectedRevision` (0 = nothing stored).
 * If another tab has written in the meantime, returns a conflict instead of
 * overwriting its data.
 */
export function saveData(data: WorkspaceData, expectedRevision: number): SaveResult {
  let stored: number | null;
  try {
    getStorage();
    stored = currentStoredRevision();
  } catch (e) {
    return { ok: false, kind: 'unavailable', message: describeError(e) };
  }
  if (stored !== expectedRevision) {
    return {
      ok: false,
      kind: 'conflict',
      message: 'Saved data was changed elsewhere (probably another tab).',
    };
  }
  return write(data, expectedRevision + 1);
}

/** Explicit overwrite (user-confirmed): import, "keep this tab", reset after corruption. */
export function overwriteData(data: WorkspaceData): SaveResult {
  const stored = currentStoredRevision();
  return write(data, (stored ?? 0) + 1);
}

/* ------------------------------------------------------------------ */
/* Backups                                                             */
/* ------------------------------------------------------------------ */

export interface BackupSummary {
  exportedAt: string | null;
  /** Schema version of the file (older versions are migrated on import). */
  schemaVersion: number;
  tasks: number;
  todayTasks: number;
  completedTasks: number;
  sections: number;
  items: number;
}

export type BackupParseResult =
  | { ok: true; data: WorkspaceData; summary: BackupSummary }
  | { ok: false; errors: string[] };

export function buildBackup(data: WorkspaceData): string {
  return JSON.stringify(
    {
      app: APP_ID,
      kind: 'backup',
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      data: toPersistable(data),
    },
    null,
    2
  );
}

export function backupFilename(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp =
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `_${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`;
  return `ceneboard-backup-${stamp}.json`;
}

/** Parses and fully validates a backup file. Never touches storage or app state. */
export function parseBackup(text: string): BackupParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    return { ok: false, errors: [`This file is not valid JSON (${describeError(e)}).`] };
  }
  if (!isRecord(parsed) || parsed.app !== APP_ID) {
    return { ok: false, errors: ['This file is not a CeneBOARD backup.'] };
  }
  if (!isSupportedVersion(parsed.schemaVersion)) {
    return {
      ok: false,
      errors: [
        `Backup schema version ${JSON.stringify(parsed.schemaVersion)} is not supported ` +
          `(this app reads versions ${OLDEST_SUPPORTED_VERSION}–${SCHEMA_VERSION}).`,
      ],
    };
  }
  const result = validateWorkspaceData(parsed.data, parsed.schemaVersion);
  if (!result.ok) return { ok: false, errors: result.errors };
  const { tasks, sections, items } = result.data;
  return {
    ok: true,
    data: result.data,
    summary: {
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : null,
      schemaVersion: parsed.schemaVersion,
      tasks: tasks.length,
      todayTasks: tasks.filter((t) => t.isToday).length,
      completedTasks: tasks.filter((t) => t.completed).length,
      sections: sections.length,
      items: items.length,
    },
  };
}

export function downloadText(filename: string, text: string): void {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
