import type { CustomSection, SectionItem, Task, FieldDefinition } from '../types/workspace';

/** v2.6: the workspace starts with 0 sections, 0 items and 0 tasks. */
export const DEFAULT_SECTIONS: CustomSection[] = [];
export const INITIAL_ITEMS: SectionItem[] = [];
export const INITIAL_TASKS: Task[] = [];

export { DEFAULT_SECTION_COLOR } from '../domain/defaults';

/** 12 vividly different, high-contrast preset colours. */
export const SECTION_COLOR_SWATCHES: { label: string; hex: string }[] = [
  { label: 'Crimson Red', hex: '#EF4444' },
  { label: 'Tangerine Orange', hex: '#F97316' },
  { label: 'Solar Amber', hex: '#F59E0B' },
  { label: 'Electric Lime', hex: '#84CC16' },
  { label: 'Vivid Emerald', hex: '#10B981' },
  { label: 'Tropical Teal', hex: '#14B8A6' },
  { label: 'Neon Cyan', hex: '#06B6D4' },
  { label: 'Royal Blue', hex: '#3B82F6' },
  { label: 'Deep Indigo', hex: '#6366F1' },
  { label: 'Electric Violet', hex: '#8B5CF6' },
  { label: 'Neon Fuchsia', hex: '#D946EF' },
  { label: 'Hot Rose', hex: '#EC4899' },
];

type PresetField = Omit<FieldDefinition, 'id'>;
export interface WizardPreset {
  title: string;
  singularLabel: string;
  accentColor: string;
  fields: PresetField[];
}

/** Optional one-click section ideas in the Setup Wizard (each starts with 0 items). */
export const WIZARD_PRESET_SECTIONS: WizardPreset[] = [
  {
    title: 'Projects',
    singularLabel: 'Project',
    accentColor: '#3B82F6',
    fields: [
      { key: 'subtitle', label: 'Category / Subtitle', type: 'text', showOnCard: true, placeholder: 'e.g. Web App, Hardware, Design' },
      { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Completed', 'Paused'], showOnCard: true },
      { key: 'targetDate', label: 'Target Date', type: 'date', showOnCard: true },
      { key: 'notes', label: 'Main Descriptive Note', type: 'textarea', showOnCard: false },
      { key: 'deliverables', label: 'Key Deliverables', type: 'list', showOnCard: false },
    ],
  },
  {
    title: 'Books Read',
    singularLabel: 'Book',
    accentColor: '#10B981',
    fields: [
      { key: 'author', label: 'Author', type: 'text', showOnCard: true, placeholder: 'e.g. Martin Kleppmann' },
      { key: 'rating', label: 'Rating', type: 'select', options: ['5/5 ★', '4/5 ★', '3/5 ★', 'Reading'], showOnCard: true },
      { key: 'finishedDate', label: 'Finished Date', type: 'date', showOnCard: true },
      { key: 'notes', label: 'Review & Main Note', type: 'textarea', showOnCard: false },
    ],
  },
  {
    title: 'PCs Built',
    singularLabel: 'PC Build',
    accentColor: '#8B5CF6',
    fields: [
      { key: 'coreSpecs', label: 'CPU / GPU / RAM', type: 'text', showOnCard: true, placeholder: 'e.g. Ryzen 9 9950X · RTX 4090' },
      { key: 'purpose', label: 'Form Factor / Use', type: 'select', options: ['SFF / Mini-ITX', 'Workstation', 'Gaming Rig', 'Homelab'], showOnCard: true },
      { key: 'buildDate', label: 'Build Date', type: 'date', showOnCard: true },
      { key: 'notes', label: 'Thermals & Build Notes', type: 'textarea', showOnCard: false },
    ],
  },
  {
    title: 'Research',
    singularLabel: 'Topic',
    accentColor: '#F59E0B',
    fields: [
      { key: 'domain', label: 'Domain', type: 'text', showOnCard: true, placeholder: 'e.g. Distributed Systems' },
      { key: 'status', label: 'Stage', type: 'select', options: ['Exploring', 'Synthesizing', 'Published'], showOnCard: true },
      { key: 'date', label: 'Date', type: 'date', showOnCard: true },
      { key: 'notes', label: 'Research Summary & Notes', type: 'textarea', showOnCard: false },
    ],
  },
];
