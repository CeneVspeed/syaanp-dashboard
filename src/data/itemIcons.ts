import type React from 'react';
import type { CustomSection, SectionItem } from '../types/workspace';
import { hexToRgba } from './workspaceHelpers';

export const ITEM_ICON_OPTIONS: readonly { value: string; label: string }[] = [
  { value: '', label: 'Auto (Smart Icon)' },
  { value: 'monogram', label: 'Monogram (Initials)' },
  { value: 'monitor', label: 'Desktop / App' },
  { value: 'globe', label: 'Website / Globe' },
  { value: 'sparkles', label: 'Spark / Quiz / Idea' },
  { value: 'folder', label: 'Project / Folder' },
  { value: 'code', label: 'Code / Dev' },
  { value: 'book', label: 'Book / Reading' },
  { value: 'flask', label: 'Research / Lab' },
  { value: 'cpu', label: 'Hardware / PC' },
  { value: 'rocket', label: 'Launch / Rocket' },
  { value: 'palette', label: 'Design / Art' },
  { value: 'terminal', label: 'Terminal / CLI' },
  { value: 'layers', label: 'Layers / System' },
  { value: 'gamepad', label: 'Game / Media' },
  { value: 'wrench', label: 'Tool / Utility' },
];

export const VALID_ICON_KEYS = new Set(ITEM_ICON_OPTIONS.map((o) => o.value).filter(Boolean));

/** Smartly infers a crisp icon from item/section keywords when the user leaves icon on Auto. */
export function resolveItemIconKey(
  item: Pick<SectionItem, 'title' | 'icon' | 'values'>,
  section?: Pick<CustomSection, 'title' | 'singularLabel'>
): string {
  if (item.icon && VALID_ICON_KEYS.has(item.icon)) return item.icon;
  const sub = item.values ? Object.values(item.values).filter((v) => typeof v === 'string').join(' ') : '';
  const hay = `${item.title} ${sub} ${section?.title ?? ''} ${section?.singularLabel ?? ''}`.toLowerCase();

  if (/\b(web|website|site|landing|portal|blog|http|url|domain)\b/.test(hay)) return 'globe';
  if (/\b(quiz|trivia|spark|ai|llm|agent|idea|prompt)\b/.test(hay)) return 'sparkles';
  if (/\b(dashboard|windows|desktop|app|client|monitor|screen)\b/.test(hay)) return 'monitor';
  if (/\b(book|read|novel|author|chapter|library)\b/.test(hay)) return 'book';
  if (/\b(research|paper|study|lab|science|topic|experiment)\b/.test(hay)) return 'flask';
  if (/\b(pc|rig|gpu|cpu|hardware|build|server|homelab)\b/.test(hay)) return 'cpu';
  if (/\b(cli|terminal|shell|script|bash|powershell)\b/.test(hay)) return 'terminal';
  if (/\b(code|repo|api|sdk|dev|git|package|library)\b/.test(hay)) return 'code';
  if (/\b(design|ui|ux|art|brand|logo|figma|theme)\b/.test(hay)) return 'palette';
  if (/\b(game|gaming|play|steam|console)\b/.test(hay)) return 'gamepad';
  if (/\b(launch|startup|ship|release|rocket)\b/.test(hay)) return 'rocket';
  if (/\b(tool|utility|fix|repair|maintenance)\b/.test(hay)) return 'wrench';
  if (/\b(project|workspace|board|plan)\b/.test(hay)) return 'folder';
  return 'layers';
}

export function getMonogram(title: string): string {
  const words = title.trim().split(/[\s\-_/]+/).filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return title.trim().slice(0, 2).toUpperCase() || '•';
}

/** Semantic colors for the compact Status pill promoted into the ItemTile header. */
export function getStatusPillStyle(raw: string, accent: string): React.CSSProperties {
  const v = raw.trim().toLowerCase();
  if (/^(active|in progress|reading|exploring|live|ongoing|working|open)$/.test(v)) {
    return { background: 'rgba(16, 185, 129, 0.2)', borderColor: 'rgba(16, 185, 129, 0.5)', color: '#34D399' };
  }
  if (/^(completed|complete|done|read|finished|published|built|shipped)$/.test(v)) {
    return { background: 'rgba(59, 130, 246, 0.22)', borderColor: 'rgba(96, 165, 250, 0.5)', color: '#60A5FA' };
  }
  if (/^(planned|backlog|paused|on hold|draft|queued|pending|todo|to do)$/.test(v)) {
    return { background: 'rgba(245, 158, 11, 0.18)', borderColor: 'rgba(245, 158, 11, 0.45)', color: '#FBBF24' };
  }
  if (/^(blocked|dropped|archived|cancelled|canceled|failed)$/.test(v)) {
    return { background: 'rgba(239, 68, 68, 0.18)', borderColor: 'rgba(239, 68, 68, 0.45)', color: '#FCA5A5' };
  }
  return { background: hexToRgba(accent, 0.18), borderColor: hexToRgba(accent, 0.45), color: '#E2E8F0' };
}
