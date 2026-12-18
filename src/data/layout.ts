import type { CustomSection, FluidRect } from '../types/workspace';

export const MIN_PCT = 18;
export const MIN_SOLO_PCT = 40;
export const MIN_H = 150;
export const MAX_H = 680;

export interface LayoutRow {
  index: number;
  sections: CustomSection[];
  /** Effective width percentage of each section (solo rows use soloPct). */
  pcts: number[];
  solo: boolean;
}

export function getRect(rects: Record<string, FluidRect>, key: string, isTask = false): FluidRect {
  const r = rects[key];
  if (r && typeof r.pct === 'number' && typeof r.h === 'number') return r;
  return { pct: 50, h: isTask ? 210 : 265 };
}

/**
 * Splits visible sections into rows of `cols` panels. A row whose widths do not
 * sum to ~100 falls back to equal widths; a lone panel uses its solo width.
 */
export function computeRows(visible: CustomSection[], cols: number, rects: Record<string, FluidRect>): LayoutRow[] {
  const rows: LayoutRow[] = [];
  const n = Math.max(1, Math.min(4, cols));
  for (let i = 0; i < visible.length; i += n) {
    const secs = visible.slice(i, i + n);
    if (secs.length === 1) {
      const solo = getRect(rects, secs[0].id).soloPct;
      rows.push({ index: i / n, sections: secs, pcts: [typeof solo === 'number' ? solo : 100], solo: true });
    } else {
      const raw = secs.map((s) => Number(getRect(rects, s.id).pct) || 100 / secs.length);
      const sum = raw.reduce((a, b) => a + b, 0);
      rows.push({ index: i / n, sections: secs, pcts: Math.abs(sum - 100) > 1 ? secs.map(() => 100 / secs.length) : raw, solo: false });
    }
  }
  return rows;
}

/** Key of the panel that shares a row with `panelKey` (its resize partner), if any. */
export function getSiblingKey(panelKey: string, visible: CustomSection[], cols: number): string | null {
  if (panelKey === 'panel-today') return 'panel-all-tasks';
  if (panelKey === 'panel-all-tasks') return 'panel-today';
  const n = Math.max(1, cols);
  const idx = visible.findIndex((s) => s.id === panelKey);
  if (idx === -1) return null;
  const rowStart = Math.floor(idx / n) * n;
  const rowSecs = visible.slice(rowStart, rowStart + n);
  if (rowSecs.length <= 1) return null;
  const inRow = idx - rowStart;
  const partner = inRow < rowSecs.length - 1 ? inRow + 1 : inRow - 1;
  return rowSecs[partner] ? rowSecs[partner].id : null;
}

export function swapInList<T>(list: T[], a: T, b: T): T[] {
  const ia = list.indexOf(a);
  const ib = list.indexOf(b);
  if (ia === -1 || ib === -1) return list;
  const copy = list.slice();
  copy[ia] = list[ib];
  copy[ib] = list[ia];
  return copy;
}
