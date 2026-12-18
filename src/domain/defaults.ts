import type { CustomSection, FluidRect } from '../types/workspace';

/** Fallback accent colour when a section or item has no valid 6-digit hex colour. */
export const DEFAULT_SECTION_COLOR = '#64748B';

export function resolveSectionColor(secOrHex: CustomSection | string | undefined | null): string {
  const raw = typeof secOrHex === 'string' ? secOrHex : secOrHex && secOrHex.accentColor ? secOrHex.accentColor : '';
  const clean = String(raw || '').trim();
  return /^#[0-9A-Fa-f]{6}$/.test(clean) ? clean : DEFAULT_SECTION_COLOR;
}

/** Validates both YYYY-MM-DD syntax and real calendar date (rejects e.g. 2026-02-31 or 2026-99-99). */
export function isValidCalendarDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function normalizeDateForInput(val: unknown): string {
  const s = String(val || '').trim();
  return isValidCalendarDate(s) ? s : '';
}

export function getDefaultFluidRects(sections: CustomSection[]): Record<string, FluidRect> {
  const rects: Record<string, FluidRect> = {
    'panel-today': { pct: 50, h: 210 },
    'panel-all-tasks': { pct: 50, h: 210 },
  };
  (sections || []).forEach((s) => {
    rects[s.id] = { pct: 50, h: 265 };
  });
  return rects;
}
