export type Priority = 'urgent' | 'high' | 'medium' | 'low';
export type CoverVariant = 'orbit' | 'topography' | 'prism' | 'matrix' | 'wave' | 'bauhaus';
export type FieldType = 'text' | 'textarea' | 'select' | 'date' | 'number' | 'list' | 'url';

export interface FieldDefinition {
  id: string;
  key: string;
  label: string;
  type: FieldType;
  /** Used when type === 'select'. */
  options?: string[];
  /** Whether to show the field on the compact tile (up to 3 fields). */
  showOnCard: boolean;
  placeholder?: string;
}

export interface CustomSection {
  id: string;
  /** e.g. "Books Read", "PCs Built" */
  title: string;
  /** e.g. "Book", "PC Build" */
  singularLabel: string;
  /** Hex colour, e.g. "#3B82F6" (fallback "#64748B"). */
  accentColor: string;
  /** Toggle the decorative cover graphic on tiles. */
  showCover: boolean;
  fields: FieldDefinition[];
}

export type FieldValue = string | number | string[];

export interface SectionItem {
  id: string;
  sectionId: string;
  title: string;
  accentColor: string;
  coverVariant: CoverVariant;
  /** Optional Lucide icon key or 'monogram'; empty/omitted uses smart auto-icon. */
  icon?: string;
  /** Concise hover note (max 150 chars). */
  shortNote?: string;
  /** When true, the hover note follows the first 150 chars of the Main Note. */
  syncShortNoteWithMain?: boolean;
  userCreated?: boolean;
  values: Record<string, FieldValue>;
  createdAt?: string;
}

/** Coupled-row geometry of one panel. */
export interface FluidRect {
  /** Row width percentage. */
  pct: number;
  soloPct?: number;
  /** Row height in px (150..680). */
  h: number;
}

export interface Task {
  id: string;
  title: string;
  notes: string;
  completed: boolean;
  isToday: boolean;
  priority: Priority;
  /** Formatted from the Hours + Minutes timer picker, e.g. "1h 30m", "45m". */
  estimate: string;
  /** ISO date "YYYY-MM-DD" or "". */
  dueDate: string;
  dueLabel: string;
  /** Universal links: sectionId -> itemId. */
  links: Record<string, string>;
  userCreated?: boolean;
  createdAt?: string;
}

export interface Preferences {
  compactDensity: boolean;
  tasksEnabled: boolean;
  tasksCollapsed: boolean;
  layoutMode: 'fluid';
  gridColumns: number;
  hasCompletedOnboarding: boolean;
}

export type ExpandedSection = 'today' | 'all-tasks' | string | null;

export type SelectedEntity =
  | { type: 'task'; id: string }
  | { type: 'item'; id: string; sectionId: string }
  | null;
