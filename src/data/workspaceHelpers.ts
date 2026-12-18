import type { CustomSection, SectionItem, Task } from '../types/workspace';
import { normalizeDateForInput, resolveSectionColor } from '../domain/defaults';
export { getDefaultFluidRects, isValidCalendarDate, normalizeDateForInput, resolveSectionColor } from '../domain/defaults';

let uidSeq = 100;
export function uid(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  uidSeq += 1;
  return `${prefix}-${Date.now()}-${uidSeq}`;
}

export function clone<T>(obj: T): T {
  if (typeof structuredClone === 'function') return structuredClone(obj);
  return JSON.parse(JSON.stringify(obj)) as T;
}

export function hexToRgba(hex: string, alpha: number): string {
  const h = resolveSectionColor(hex).replace('#', '');
  const rRaw = parseInt(h.slice(0, 2), 16);
  const gRaw = parseInt(h.slice(2, 4), 16);
  const bRaw = parseInt(h.slice(4, 6), 16);
  const r = Number.isNaN(rRaw) ? 100 : rRaw;
  const g = Number.isNaN(gRaw) ? 116 : gRaw;
  const b = Number.isNaN(bRaw) ? 139 : bRaw;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Local calendar date in YYYY-MM-DD format. */
export function getLocalTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** True when an open task has a valid due date strictly before today. */
export function isTaskOverdue(dueDate: string, completed: boolean): boolean {
  if (completed) return false;
  const norm = normalizeDateForInput(dueDate);
  if (!norm) return false;
  return norm < getLocalTodayIso();
}

/** Normalises a user-entered URL into a safe http(s) href, or null if unsafe/empty. */
export function toSafeHref(raw: unknown): string | null {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  if (/^https?:\/\//i.test(s)) return s;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(s)) return null; // reject javascript:, data:, etc.
  return `https://${s}`;
}

/* ---- Timer picker (Estimate / ETA) ---- */
export const ETA_HOURS_OPTIONS = [0, 1, 2, 3, 4, 5, 6, 8, 10, 12];
export const ETA_MINS_OPTIONS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

export function parseEtaToHoursMins(estStr: string): { hours: number; mins: number } {
  const s = String(estStr || '').toLowerCase().trim();
  let h = 0;
  let m = 45;
  const hMatch = s.match(/(\d+)\s*h/);
  const mMatch = s.match(/(\d+)\s*m/);
  if (hMatch || mMatch) {
    h = hMatch ? parseInt(hMatch[1], 10) : 0;
    m = mMatch ? parseInt(mMatch[1], 10) : 0;
  }
  if (!ETA_MINS_OPTIONS.includes(m)) {
    m = Math.round(m / 5) * 5;
    if (m >= 60) m = 55;
  }
  if (!ETA_HOURS_OPTIONS.includes(h)) {
    h = Math.min(12, Math.max(0, h));
    // Snap to the nearest hour option that exists in the picker.
    h = ETA_HOURS_OPTIONS.reduce((best, o) => (Math.abs(o - h) < Math.abs(best - h) ? o : best), 0);
  }
  return { hours: h, mins: m };
}

export function formatEtaFromHoursMins(hours: number, mins: number): string {
  const h = Number(hours) || 0;
  const m = Number(mins) || 0;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  if (m > 0) return `${m}m`;
  return '0m';
}

export function parseEstimateMinutes(estStr: string): number {
  const s = String(estStr || '').toLowerCase();
  let mins = 0;
  const hMatch = s.match(/(\d+)\s*h/);
  const mMatch = s.match(/(\d+)\s*m/);
  if (hMatch) mins += parseInt(hMatch[1], 10) * 60;
  if (mMatch) mins += parseInt(mMatch[1], 10);
  return mins > 0 ? mins : 9999;
}

/* ---- Item notes ---- */
export function getMainNoteForItem(section: CustomSection | null | undefined, item: Pick<SectionItem, 'values'> | null | undefined): string {
  if (!item || !item.values) return '';
  if (typeof item.values.notes === 'string' && item.values.notes.trim()) return item.values.notes.trim();
  const longField = (section && section.fields ? section.fields : []).find(
    (f) => f.type === 'textarea' || f.key === 'notes' || f.key === 'description' || f.key === 'summary' || f.key === 'review'
  );
  if (longField) {
    const v = item.values[longField.key];
    if (v) return String(v).trim();
  }
  return '';
}

export function getEffectiveShortNote(
  section: CustomSection | null | undefined,
  item: Pick<SectionItem, 'values' | 'shortNote' | 'syncShortNoteWithMain'> | null | undefined
): string {
  if (!item) return '';
  if (item.syncShortNoteWithMain) {
    const mainNote = getMainNoteForItem(section, item);
    return (mainNote || item.shortNote || '').slice(0, 150);
  }
  return String(item.shortNote || '').slice(0, 150);
}

/** Closest deadline first; tasks without a deadline are last (then shortest ETA). */
export function sortTasksByClosestDeadline(taskList: Task[]): Task[] {
  return (taskList || []).slice().sort((a, b) => {
    const da = normalizeDateForInput(a.dueDate);
    const db = normalizeDateForInput(b.dueDate);
    if (da && !db) return -1;
    if (!da && db) return 1;
    if (da && db && da !== db) return da.localeCompare(db);
    return parseEstimateMinutes(a.estimate) - parseEstimateMinutes(b.estimate);
  });
}

export function getSortedTasksForItem(tasks: Task[], sectionId: string, itemId: string): Task[] {
  return sortTasksByClosestDeadline(tasks.filter((t) => t.links && t.links[sectionId] === itemId));
}

/** All tasks linked to ANY item of the section, closest deadline first. */
export function getSortedTasksForSection(tasks: Task[], sectionId: string): Task[] {
  return sortTasksByClosestDeadline(tasks.filter((t) => Boolean(t.links && t.links[sectionId])));
}

export function matchesLinkFilter(task: Task, filter: string): boolean {
  const activeLinks = Object.entries(task.links || {}).filter(([, id]) => Boolean(id));
  if (filter === 'any' && activeLinks.length === 0) return false;
  if (filter === 'independent' && activeLinks.length > 0) return false;
  if (filter !== 'all' && filter !== 'any' && filter !== 'independent' && !(task.links && task.links[filter])) return false;
  return true;
}

/* ---- Search ---- */

export function matchesTaskSearch(
  task: Task,
  q: string,
  sections: CustomSection[],
  items: SectionItem[],
  sectionById?: Map<string, CustomSection>,
  itemById?: Map<string, SectionItem>
): boolean {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  if (task.title.toLowerCase().includes(s) || (task.notes && task.notes.toLowerCase().includes(s))) return true;
  for (const [secId, itId] of Object.entries(task.links || {})) {
    const it = itemById ? itemById.get(itId) : items.find((x) => x.id === itId);
    const sec = sectionById ? sectionById.get(secId) : sections.find((x) => x.id === secId);
    if (it && it.title.toLowerCase().includes(s)) return true;
    if (sec && sec.title.toLowerCase().includes(s)) return true;
  }
  return false;
}

/** Items of one section that match the global search (title, shortNote, or any field value). */
export function filterSectionItems(items: SectionItem[], sectionId: string, query: string): SectionItem[] {
  const q = query.trim().toLowerCase();
  return items.filter((it) => {
    if (it.sectionId !== sectionId) return false;
    if (!q) return true;
    if (it.title.toLowerCase().includes(q)) return true;
    if (it.shortNote && it.shortNote.toLowerCase().includes(q)) return true;
    return Object.values(it.values || {}).some((v) => String(Array.isArray(v) ? v.join(' ') : v).toLowerCase().includes(q));
  });
}
