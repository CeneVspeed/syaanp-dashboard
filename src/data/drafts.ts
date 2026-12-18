import type { CoverVariant, Priority, CustomSection, FieldDefinition, FieldValue } from '../types/workspace';
import { SECTION_COLOR_SWATCHES, WIZARD_PRESET_SECTIONS } from './initialData';
import { clone, normalizeDateForInput, resolveSectionColor, uid } from './workspaceHelpers';

/* Draft types and pure helpers shared by the editing dialogs. */

export interface TaskFormValues {
  title: string;
  notes: string;
  priority: Priority;
  etaHours: number;
  etaMins: number;
  dueDate: string;
}

export const showPickerOnClick = (e: import('react').MouseEvent<HTMLInputElement>) => {
  const el = e.currentTarget as HTMLInputElement & { showPicker?: () => void };
  if (el.showPicker) {
    try {
      el.showPicker();
    } catch {
      /* picker not available */
    }
  }
};

export type DraftValues = Record<string, FieldValue>;

/** Converts draft input values to stored values (lists split by line, numbers parsed, dates validated). */
export function draftToValues(section: CustomSection, draft: DraftValues): Record<string, FieldValue> {
  const out: Record<string, FieldValue> = {};
  section.fields.forEach((f) => {
    const raw = draft[f.key];
    if (raw === undefined) return;
    if (f.type === 'list') {
      out[f.key] = Array.isArray(raw) ? raw : String(raw).split('\n').map((s) => s.trim()).filter(Boolean);
    } else if (f.type === 'number') {
      out[f.key] = raw === '' ? '' : Number(raw) || 0;
    } else if (f.type === 'date') {
      out[f.key] = normalizeDateForInput(raw);
    } else {
      out[f.key] = Array.isArray(raw) ? raw.join('\n') : raw;
    }
  });
  return out;
}

/** Stored values -> editable draft values (list as one entry per line). */
export function valuesToDraft(section: CustomSection, values: Record<string, FieldValue>): DraftValues {
  const out: DraftValues = {};
  section.fields.forEach((f) => {
    const v = values[f.key];
    if (v === undefined) return;
    out[f.key] = f.type === 'list' ? (Array.isArray(v) ? v.join('\n') : String(v)) : Array.isArray(v) ? v.join('\n') : v;
  });
  return out;
}

export interface TaskDraft extends TaskFormValues {
  selectedLinkSectionId: string;
  links: Record<string, string>;
  pinToday: boolean;
}

export interface ItemDraft {
  title: string;
  shortNote: string;
  sync: boolean;
  values: DraftValues;
  coverVariant: CoverVariant;
  /** Optional icon key ('', 'monogram', 'monitor', 'globe', etc.). */
  icon: string;
  /** Empty means "use the section colour". */
  accent: string;
}

export const EMPTY_TASK_DRAFT: TaskDraft = {
  title: '', notes: '', priority: 'medium', etaHours: 0, etaMins: 45, dueDate: '', selectedLinkSectionId: '', links: {}, pinToday: true,
};
export const EMPTY_ITEM_DRAFT: ItemDraft = { title: '', shortNote: '', sync: false, values: {}, coverVariant: 'orbit', icon: '', accent: '' };

export const NEW_SECTION_FIELDS = (): FieldDefinition[] => [
  { id: 'f-1', key: 'subtitle', label: 'Category / Subtitle', type: 'text', showOnCard: true },
  { id: 'f-2', key: 'status', label: 'Status', type: 'select', options: ['Planned', 'In Progress', 'Completed'], showOnCard: true },
  { id: 'f-3', key: 'date', label: 'Date', type: 'date', showOnCard: true },
  { id: 'f-4', key: 'notes', label: 'Notes & Highlights', type: 'textarea', showOnCard: false },
];

export const newSectionDraft = (): CustomSection => ({
  id: uid('sec'),
  title: '',
  singularLabel: '',
  accentColor: SECTION_COLOR_SWATCHES[0].hex,
  showCover: true,
  fields: NEW_SECTION_FIELDS(),
});

export interface OnboardingDraft {
  sectionsList: CustomSection[];
  selectedIds: string[];
  pendingCustomName: string;
  pendingCustomColor: string;
  tasksEnabled: boolean;
}

export const newOnboardingDraft = (sections: CustomSection[], tasksEnabled: boolean): OnboardingDraft => ({
  sectionsList: clone(sections),
  selectedIds: sections.map((s) => s.id),
  pendingCustomName: '',
  pendingCustomColor: SECTION_COLOR_SWATCHES[0].hex,
  tasksEnabled,
});

/** Section created from a typed name in the wizard (default fields). */
export function makeCustomSection(name: string, color: string): CustomSection {
  const id = uid('sec-custom');
  return {
    id,
    title: name,
    singularLabel: name.replace(/s$/i, '') || 'Entry',
    accentColor: resolveSectionColor(color),
    showCover: true,
    fields: [
      { id: `f-sub-${id}`, key: 'subtitle', label: 'Subtitle / Category', type: 'text', showOnCard: true, placeholder: `e.g. Core category for ${name}` },
      { id: `f-st-${id}`, key: 'status', label: 'Status', type: 'select', options: ['Planned', 'In Progress', 'Completed'], showOnCard: true },
      { id: `f-dt-${id}`, key: 'date', label: 'Date', type: 'date', showOnCard: true },
      { id: `f-nt-${id}`, key: 'notes', label: 'Notes & Highlights', type: 'textarea', showOnCard: false },
    ],
  };
}

export function togglePreset(draft: OnboardingDraft, presetTitle: string): OnboardingDraft {
  const preset = WIZARD_PRESET_SECTIONS.find((p) => p.title === presetTitle);
  if (!preset) return draft;
  const existing = draft.sectionsList.find((s) => s.title.toLowerCase() === preset.title.toLowerCase());
  if (existing) {
    const on = draft.selectedIds.includes(existing.id);
    return { ...draft, selectedIds: on ? draft.selectedIds.filter((x) => x !== existing.id) : [...draft.selectedIds, existing.id] };
  }
  const id = uid('sec');
  const sec: CustomSection = {
    id,
    title: preset.title,
    singularLabel: preset.singularLabel,
    accentColor: preset.accentColor,
    showCover: true,
    fields: preset.fields.map((f, i) => ({ ...f, id: `f-${id}-${i}`, options: f.options ? [...f.options] : undefined })),
  };
  return { ...draft, sectionsList: [...draft.sectionsList, sec], selectedIds: [...draft.selectedIds, id] };
}

export function addCustomSection(draft: OnboardingDraft): OnboardingDraft {
  const name = draft.pendingCustomName.trim();
  if (!name) return draft;
  const existing = draft.sectionsList.find((s) => s.title.toLowerCase() === name.toLowerCase());
  if (existing) {
    const selectedIds = draft.selectedIds.includes(existing.id) ? draft.selectedIds : [...draft.selectedIds, existing.id];
    return { ...draft, selectedIds, pendingCustomName: '' };
  }
  const sec = makeCustomSection(name, draft.pendingCustomColor);
  return { ...draft, sectionsList: [...draft.sectionsList, sec], selectedIds: [...draft.selectedIds, sec.id], pendingCustomName: '' };
}
