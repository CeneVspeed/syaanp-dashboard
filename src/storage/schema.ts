import type {
  CoverVariant,
  CustomSection,
  FieldDefinition,
  FieldType,
  FieldValue,
  FluidRect,
  Preferences,
  Priority,
  SectionItem,
  Task,
} from '../types/workspace';
import { validateLegacyData } from './legacy';
import { migrateLegacy } from './migration';
import { DEFAULT_SECTION_COLOR, getDefaultFluidRects, isValidCalendarDate } from '../domain/defaults';

/**
 * Current version of the saved / exported data format.
 *   1: tasks, projects, researchTopics, preferences
 *   2: adds `orders` (manual arrangement of the four fixed sections)
 *   3: custom sections, section items, universal task links, fluid layout, preferences
 * Version 1 and 2 data and backups are still accepted and migrated in memory
 * (see migrateLegacy). Newer versions are never overwritten.
 */
export const SCHEMA_VERSION = 3;
export const OLDEST_SUPPORTED_VERSION = 1;

const RESERVED_SECTION_IDS = new Set(['panel-today', 'panel-all-tasks']);

export const DEFAULT_PREFERENCES: Preferences = {
  compactDensity: true,
  tasksEnabled: true,
  tasksCollapsed: false,
  layoutMode: 'fluid',
  gridColumns: 2,
  hasCompletedOnboarding: false,
};

/** Everything that is persisted. Transient UI state (dialogs, search, hover, toasts) is excluded. */
export interface WorkspaceData {
  sections: CustomSection[];
  items: SectionItem[];
  tasks: Task[];
  fluidRects: Record<string, FluidRect>;
  selectedSectionIds: string[];
  preferences: Preferences;
}

export const EMPTY_WORKSPACE: WorkspaceData = {
  sections: [],
  items: [],
  tasks: [],
  fluidRects: getDefaultFluidRects([]),
  selectedSectionIds: [],
  preferences: { ...DEFAULT_PREFERENCES },
};

const PRIORITIES: readonly Priority[] = ['urgent', 'high', 'medium', 'low'];
const FIELD_TYPES: readonly FieldType[] = ['text', 'textarea', 'select', 'date', 'number', 'list', 'url'];
const COVER_VARIANTS: readonly CoverVariant[] = ['orbit', 'topography', 'prism', 'matrix', 'wave', 'bauhaus'];

export type ValidationResult = { ok: true; data: WorkspaceData } | { ok: false; errors: string[] };

type Rec = Record<string, unknown>;
const isRecord = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const MAX_ERRORS = 8;

/**
 * Validates an unknown value as WorkspaceData of the given schema version.
 * Versions 1 and 2 are validated with their original rules and then migrated.
 */
export function validateWorkspaceData(input: unknown, version: number = SCHEMA_VERSION): ValidationResult {
  if (version < 3) {
    const legacy = validateLegacyData(input, version);
    return legacy.ok ? { ok: true, data: migrateLegacy(legacy.data) } : legacy;
  }
  const errors: string[] = [];
  const err = (msg: string) => {
    if (errors.length < MAX_ERRORS) errors.push(msg);
  };
  if (!isRecord(input)) return { ok: false, errors: ['Data must be an object.'] };

  const str = (r: Rec, key: string, where: string): string => {
    const v = r[key];
    if (typeof v !== 'string') {
      err(`${where}: "${key}" must be text.`);
      return '';
    }
    return v;
  };
  const nonEmptyStr = (r: Rec, key: string, where: string): string => {
    const v = str(r, key, where);
    if (typeof r[key] === 'string' && v.trim() === '') {
      err(`${where}: "${key}" must not be empty.`);
    }
    return v;
  };
  const optStr = (r: Rec, key: string, where: string): string | undefined => {
    const v = r[key];
    if (v === undefined) return undefined;
    if (typeof v !== 'string') {
      err(`${where}: "${key}" must be text when present.`);
      return undefined;
    }
    return v;
  };
  const bool = (r: Rec, key: string, where: string): boolean => {
    const v = r[key];
    if (typeof v !== 'boolean') {
      err(`${where}: "${key}" must be true or false.`);
      return false;
    }
    return v;
  };
  const oneOf = <T extends string>(r: Rec, key: string, allowed: readonly T[], where: string): T => {
    const v = r[key];
    if (typeof v !== 'string' || !allowed.includes(v as T)) {
      err(`${where}: "${key}" must be one of ${allowed.join(', ')}.`);
      return allowed[0];
    }
    return v as T;
  };
  const id = (r: Rec, where: string, seen: Set<string>, reserved?: Set<string>): string => {
    const v = r.id;
    if (typeof v !== 'string' || v.trim() === '') {
      err(`${where}: "id" must be non-empty text.`);
      return '';
    }
    if (reserved && reserved.has(v)) err(`${where}: "${v}" is a reserved panel id.`);
    if (seen.has(v)) err(`${where}: duplicate id "${v}".`);
    seen.add(v);
    return v;
  };
  const list = (key: string): unknown[] => {
    const v = input[key];
    if (!Array.isArray(v)) {
      err(`"${key}" must be a list.`);
      return [];
    }
    return v;
  };
  const hex = (r: Rec, key: string, where: string): string => {
    const v = r[key];
    if (typeof v !== 'string') {
      err(`${where}: "${key}" must be text.`);
      return DEFAULT_SECTION_COLOR;
    }
    return /^#[0-9A-Fa-f]{6}$/.test(v) ? v : DEFAULT_SECTION_COLOR;
  };

  const sectionIds = new Set<string>();
  const sections: CustomSection[] = list('sections')
    .map((raw, i) => {
      const where = `Section #${i + 1}`;
      if (!isRecord(raw)) {
        err(`${where} must be an object.`);
        return null;
      }
      const fieldIds = new Set<string>();
      const fieldKeys = new Set<string>();
      const fieldsRaw = raw.fields;
      if (!Array.isArray(fieldsRaw)) err(`${where}: "fields" must be a list.`);
      const fields: FieldDefinition[] = (Array.isArray(fieldsRaw) ? fieldsRaw : [])
        .map((f, j) => {
          const fw = `${where}, field #${j + 1}`;
          if (!isRecord(f)) {
            err(`${fw} must be an object.`);
            return null;
          }
          const def: FieldDefinition = {
            id: id(f, fw, fieldIds),
            key: str(f, 'key', fw),
            label: str(f, 'label', fw),
            type: oneOf(f, 'type', FIELD_TYPES, fw),
            showOnCard: bool(f, 'showOnCard', fw),
          };
          if (fieldKeys.has(def.key)) err(`${fw}: duplicate key "${def.key}".`);
          fieldKeys.add(def.key);
          if (f.options !== undefined) {
            if (!Array.isArray(f.options) || f.options.some((o) => typeof o !== 'string')) err(`${fw}: "options" must be a list of text values.`);
            else def.options = [...(f.options as string[])];
          }
          const ph = optStr(f, 'placeholder', fw);
          if (ph !== undefined) def.placeholder = ph;
          return def;
        })
        .filter((f): f is FieldDefinition => f !== null);
      return {
        id: id(raw, where, sectionIds, RESERVED_SECTION_IDS),
        title: nonEmptyStr(raw, 'title', where),
        singularLabel: str(raw, 'singularLabel', where),
        accentColor: hex(raw, 'accentColor', where),
        showCover: bool(raw, 'showCover', where),
        fields,
      };
    })
    .filter((s): s is CustomSection => s !== null);

  const itemIds = new Set<string>();
  const itemSection = new Map<string, string>();
  const items: SectionItem[] = list('items')
    .map((raw, i) => {
      const where = `Item #${i + 1}`;
      if (!isRecord(raw)) {
        err(`${where} must be an object.`);
        return null;
      }
      const sectionId = str(raw, 'sectionId', where);
      if (sectionId && !sectionIds.has(sectionId)) err(`${where}: belongs to section "${sectionId}", which does not exist.`);
      const values: Record<string, FieldValue> = {};
      if (!isRecord(raw.values)) err(`${where}: "values" must be an object.`);
      else {
        Object.entries(raw.values).forEach(([k, v]) => {
          if (typeof v === 'string' || typeof v === 'number') values[k] = v;
          else if (Array.isArray(v) && v.every((x) => typeof x === 'string')) values[k] = [...(v as string[])];
          else err(`${where}: value "${k}" must be text, a number or a list of text.`);
        });
      }
      const item: SectionItem = {
        id: id(raw, where, itemIds),
        sectionId,
        title: nonEmptyStr(raw, 'title', where),
        accentColor: hex(raw, 'accentColor', where),
        coverVariant: oneOf(raw, 'coverVariant', COVER_VARIANTS, where),
        icon: optStr(raw, 'icon', where),
        values,
      };
      itemSection.set(item.id, sectionId);
      const shortNote = optStr(raw, 'shortNote', where);
      if (shortNote !== undefined) item.shortNote = shortNote.slice(0, 150);
      if (raw.syncShortNoteWithMain !== undefined) item.syncShortNoteWithMain = bool(raw, 'syncShortNoteWithMain', where);
      if (raw.userCreated !== undefined) item.userCreated = bool(raw, 'userCreated', where);
      const createdAt = optStr(raw, 'createdAt', where);
      if (createdAt !== undefined) item.createdAt = createdAt;
      return item;
    })
    .filter((x): x is SectionItem => x !== null);

  const taskIds = new Set<string>();
  const tasks: Task[] = list('tasks')
    .map((raw, i) => {
      const where = `Task #${i + 1}`;
      if (!isRecord(raw)) {
        err(`${where} must be an object.`);
        return null;
      }
      const links: Record<string, string> = {};
      if (raw.links !== undefined) {
        if (!isRecord(raw.links)) err(`${where}: "links" must be an object.`);
        else
          Object.entries(raw.links).forEach(([secId, itemId]) => {
            if (itemId === '' || itemId === null || itemId === undefined) return;
            if (typeof itemId !== 'string') return err(`${where}: link for "${secId}" must be text.`);
            if (!sectionIds.has(secId)) return err(`${where}: links to section "${secId}", which does not exist.`);
            if (itemSection.get(itemId) !== secId) return err(`${where}: links to item "${itemId}", which does not exist in section "${secId}".`);
            links[secId] = itemId;
          });
      }
      const dueDate = optStr(raw, 'dueDate', where) ?? '';
      if (dueDate !== '' && !isValidCalendarDate(dueDate)) err(`${where}: "dueDate" must be empty or a valid YYYY-MM-DD date.`);
      const task: Task = {
        id: id(raw, where, taskIds),
        title: nonEmptyStr(raw, 'title', where),
        notes: str(raw, 'notes', where),
        completed: bool(raw, 'completed', where),
        isToday: bool(raw, 'isToday', where),
        priority: oneOf(raw, 'priority', PRIORITIES, where),
        estimate: str(raw, 'estimate', where),
        dueDate,
        dueLabel: optStr(raw, 'dueLabel', where) ?? '',
        links,
      };
      if (raw.userCreated !== undefined) task.userCreated = bool(raw, 'userCreated', where);
      const createdAt = optStr(raw, 'createdAt', where);
      if (createdAt !== undefined) task.createdAt = createdAt;
      return task;
    })
    .filter((t): t is Task => t !== null);

  const fluidRects: Record<string, FluidRect> = getDefaultFluidRects(sections);
  if (input.fluidRects !== undefined) {
    if (!isRecord(input.fluidRects)) err('"fluidRects" must be an object.');
    else
      Object.entries(input.fluidRects).forEach(([k, v]) => {
        if (!isRecord(v) || typeof v.pct !== 'number' || typeof v.h !== 'number' || !Number.isFinite(v.pct) || !Number.isFinite(v.h)) {
          err(`fluidRects: "${k}" must have numeric "pct" and "h".`);
          return;
        }
        if (k !== 'panel-today' && k !== 'panel-all-tasks' && !sectionIds.has(k)) return; // stale: ignored
        const rect: FluidRect = { pct: Math.min(82, Math.max(18, v.pct)), h: Math.min(680, Math.max(150, v.h)) };
        if (typeof v.soloPct === 'number' && Number.isFinite(v.soloPct)) rect.soloPct = Math.min(100, Math.max(40, v.soloPct));
        fluidRects[k] = rect;
      });
  }

  let selectedSectionIds: string[] = [];
  if (input.selectedSectionIds !== undefined) {
    if (!Array.isArray(input.selectedSectionIds) || input.selectedSectionIds.some((x) => typeof x !== 'string')) {
      err('"selectedSectionIds" must be a list of IDs.');
    } else {
      selectedSectionIds = (input.selectedSectionIds as string[]).filter((x, i, a) => sectionIds.has(x) && a.indexOf(x) === i);
    }
  }

  const preferences: Preferences = { ...DEFAULT_PREFERENCES };
  if (input.preferences !== undefined) {
    if (!isRecord(input.preferences)) err('"preferences" must be an object.');
    else {
      const p = input.preferences;
      (['compactDensity', 'tasksEnabled', 'tasksCollapsed', 'hasCompletedOnboarding'] as const).forEach((k) => {
        if (p[k] === undefined) return;
        if (typeof p[k] !== 'boolean') err(`preferences: "${k}" must be true or false.`);
        else preferences[k] = p[k] as boolean;
      });
      if (p.gridColumns !== undefined) {
        if (typeof p.gridColumns !== 'number' || !Number.isInteger(p.gridColumns) || p.gridColumns < 1 || p.gridColumns > 4) {
          err('preferences: "gridColumns" must be a whole number from 1 to 4.');
        } else preferences.gridColumns = p.gridColumns;
      }
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, data: { sections, items, tasks, fluidRects, selectedSectionIds, preferences } };
}

/** Strips transient state and stale references before writing. */
export function toPersistable(data: WorkspaceData): WorkspaceData {
  const sectionIds = new Set(data.sections.map((s) => s.id));
  const rects: Record<string, FluidRect> = {};
  Object.entries(data.fluidRects).forEach(([k, v]) => {
    if (k === 'panel-today' || k === 'panel-all-tasks' || sectionIds.has(k)) rects[k] = v;
  });
  return {
    sections: data.sections,
    items: data.items,
    tasks: data.tasks,
    fluidRects: rects,
    selectedSectionIds: data.selectedSectionIds.filter((x) => sectionIds.has(x)),
    preferences: data.preferences,
  };
}
