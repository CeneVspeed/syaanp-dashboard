import type { CustomSection, FieldDefinition, SectionItem, Task } from '../types/workspace';
import type { LegacyData } from './legacy';
import type { WorkspaceData } from './schema';
import { getDefaultFluidRects, resolveSectionColor, normalizeDateForInput } from '../domain/defaults';

export const LEGACY_PROJECTS_SECTION_ID = 'sec-projects';
export const LEGACY_RESEARCH_SECTION_ID = 'sec-research';

const field = (key: string, label: string, type: FieldDefinition['type'], showOnCard: boolean, options?: string[]): FieldDefinition => ({
  id: `fld-${key}`,
  key,
  label,
  type,
  showOnCard,
  ...(options ? { options } : {}),
});

const applyOrder = <T extends { id: string }>(records: T[], order: string[]): T[] => {
  const byId = new Map(records.map((r) => [r.id, r]));
  const out: T[] = [];
  order.forEach((id) => {
    const r = byId.get(id);
    if (r) {
      out.push(r);
      byId.delete(id);
    }
  });
  return [...out, ...records.filter((r) => byId.has(r.id))];
};

/**
 * Schema v1/v2 → v3. Projects and research topics become two custom sections
 * ("Projects", "Research") with the old fields kept as custom fields, and task
 * projectId / researchId become universal links. No record is dropped.
 * Duplicate IDs across the legacy project/research namespaces are deduplicated
 * cleanly and remapped on linked tasks so v3 item IDs remain globally unique.
 */
export function migrateLegacy(legacy: LegacyData): WorkspaceData {
  const sections: CustomSection[] = [];
  const items: SectionItem[] = [];
  const seenItemIds = new Set<string>();
  const researchIdMap = new Map<string, string>();

  if (legacy.projects.length > 0) {
    sections.push({
      id: LEGACY_PROJECTS_SECTION_ID,
      title: 'Projects',
      singularLabel: 'Project',
      accentColor: '#3B82F6',
      showCover: true,
      fields: [
        field('subtitle', 'Category / Subtitle', 'text', true),
        field('status', 'Status', 'select', true, ['Active', 'Planning', 'Review']),
        field('targetDate', 'Target Date', 'text', true),
        field('notes', 'Main Descriptive Note', 'textarea', false),
        field('deliverables', 'Key Deliverables', 'list', false),
      ],
    });
    applyOrder(legacy.projects, legacy.orders.projects).forEach((p) => {
      seenItemIds.add(p.id);
      items.push({
        id: p.id,
        sectionId: LEGACY_PROJECTS_SECTION_ID,
        title: p.title,
        accentColor: resolveSectionColor(p.accentColor),
        coverVariant: p.coverVariant,
        shortNote: '',
        syncShortNoteWithMain: true,
        values: { subtitle: p.subtitle, status: p.status, targetDate: p.targetDate, notes: p.description, deliverables: [...p.deliverables] },
      });
    });
  }

  if (legacy.researchTopics.length > 0) {
    sections.push({
      id: LEGACY_RESEARCH_SECTION_ID,
      title: 'Research',
      singularLabel: 'Topic',
      accentColor: '#F59E0B',
      showCover: true,
      fields: [
        field('domain', 'Domain', 'text', true),
        field('status', 'Stage', 'select', true, ['Exploring', 'Synthesizing', 'Archived']),
        field('keyQuestion', 'Key Question', 'text', false),
        field('notes', 'Research Summary & Notes', 'textarea', false),
        field('findings', 'Findings', 'list', false),
        field('sourcesCount', 'Sources', 'number', false),
        field('lastUpdated', 'Last Updated', 'text', false),
      ],
    });
    applyOrder(legacy.researchTopics, legacy.orders.research).forEach((r) => {
      let nextId = r.id;
      if (seenItemIds.has(nextId)) {
        let suffix = 1;
        nextId = `${r.id}-research`;
        while (seenItemIds.has(nextId)) {
          suffix += 1;
          nextId = `${r.id}-research-${suffix}`;
        }
      }
      seenItemIds.add(nextId);
      researchIdMap.set(r.id, nextId);
      items.push({
        id: nextId,
        sectionId: LEGACY_RESEARCH_SECTION_ID,
        title: r.title,
        accentColor: resolveSectionColor(r.accentColor),
        coverVariant: r.coverVariant,
        shortNote: '',
        syncShortNoteWithMain: true,
        values: {
          domain: r.domain,
          status: r.status,
          keyQuestion: r.keyQuestion,
          notes: r.summary,
          findings: [...r.findings],
          sourcesCount: r.sourcesCount,
          lastUpdated: r.lastUpdated,
        },
      });
    });
  }

  const tasks: Task[] = applyOrder(legacy.tasks, legacy.orders.allTasks).map((t) => {
    const links: Record<string, string> = {};
    if (t.projectId) links[LEGACY_PROJECTS_SECTION_ID] = t.projectId;
    if (t.researchId) links[LEGACY_RESEARCH_SECTION_ID] = researchIdMap.get(t.researchId) ?? t.researchId;
    return {
      id: t.id,
      title: t.title,
      notes: t.notes,
      completed: t.completed,
      isToday: t.isToday,
      priority: t.priority,
      estimate: t.estimate,
      dueDate: normalizeDateForInput(t.dueLabel),
      dueLabel: t.dueLabel,
      links,
      createdAt: t.createdAt,
    };
  });

  return {
    sections,
    items,
    tasks,
    fluidRects: getDefaultFluidRects(sections),
    selectedSectionIds: [],
    preferences: {
      compactDensity: legacy.compactDensity,
      tasksEnabled: true,
      tasksCollapsed: false,
      layoutMode: 'fluid',
      gridColumns: 2,
      hasCompletedOnboarding: sections.length > 0 || tasks.length > 0,
    },
  };
}
