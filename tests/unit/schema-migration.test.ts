import { describe, expect, it } from 'vitest';
import { validateWorkspaceData, EMPTY_WORKSPACE, toPersistable } from '../../src/storage/schema';
import { migrateLegacy } from '../../src/storage/migration';
import type { LegacyData } from '../../src/storage/legacy';

describe('schema v3 validation', () => {
  it('accepts EMPTY_WORKSPACE', () => {
    const res = validateWorkspaceData(EMPTY_WORKSPACE, 3);
    expect(res.ok).toBe(true);
  });

  it('rejects reserved panel IDs, empty titles, and impossible calendar dates', () => {
    const res = validateWorkspaceData(
      {
        sections: [{ id: 'panel-today', title: '   ', singularLabel: 'X', accentColor: '#3B82F6', showCover: true, fields: [] }],
        items: [{ id: 'it-1', sectionId: 'panel-today', title: '', accentColor: '#3B82F6', coverVariant: 'orbit', values: {} }],
        tasks: [{ id: 't-1', title: 'Task', notes: '', completed: false, isToday: false, priority: 'medium', estimate: '30m', dueDate: '2026-02-31', dueLabel: '', links: {} }],
        fluidRects: {},
        selectedSectionIds: [],
        preferences: EMPTY_WORKSPACE.preferences,
      },
      3
    );
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.some((e) => e.includes('reserved panel id'))).toBe(true);
      expect(res.errors.some((e) => e.includes('must not be empty'))).toBe(true);
      expect(res.errors.some((e) => e.includes('valid YYYY-MM-DD'))).toBe(true);
    }
  });


  it('accepts url field type in Schema v3 sections', () => {
    const res = validateWorkspaceData(
      {
        ...EMPTY_WORKSPACE,
        sections: [
          {
            id: 'sec-links',
            title: 'Bookmarks',
            singularLabel: 'Bookmark',
            accentColor: '#3B82F6',
            showCover: true,
            fields: [{ id: 'f-url', key: 'link', label: 'URL', type: 'url', showOnCard: true }],
          },
        ],
      },
      3
    );
    expect(res.ok).toBe(true);
  });

  it('strips stale fluidRects and selectedSectionIds in toPersistable', () => {
    const out = toPersistable({
      ...EMPTY_WORKSPACE,
      fluidRects: { 'panel-today': { pct: 50, h: 210 }, 'ghost-sec': { pct: 50, h: 250 } },
      selectedSectionIds: ['ghost-sec'],
    });
    expect(out.fluidRects['ghost-sec']).toBeUndefined();
    expect(out.selectedSectionIds).toEqual([]);
  });
});

describe('legacy v1/v2 migration', () => {
  it('deduplicates colliding project and research IDs and remaps task links', () => {
    const legacy: LegacyData = {
      projects: [
        { id: 'shared-1', title: 'Project A', subtitle: 'Sub', description: 'Desc', status: 'Active', accentColor: '#3B82F6', coverVariant: 'orbit', targetDate: '', deliverables: [] },
      ],
      researchTopics: [
        { id: 'shared-1', title: 'Topic A', domain: 'AI', summary: 'Sum', keyQuestion: 'Q?', status: 'Exploring', accentColor: '#F59E0B', coverVariant: 'wave', sourcesCount: 1, lastUpdated: '', findings: [] },
      ],
      tasks: [
        { id: 't-1', title: 'Linked to both', notes: '', completed: false, isToday: true, priority: 'high', estimate: '30m', dueLabel: '2026-05-01', createdAt: '2026-01-01T00:00:00.000Z', projectId: 'shared-1', researchId: 'shared-1' },
      ],
      compactDensity: true,
      orders: { today: ['t-1'], allTasks: ['t-1'], projects: ['shared-1'], research: ['shared-1'] },
    };

    const migrated = migrateLegacy(legacy);
    const ids = migrated.items.map((i) => i.id);
    expect(new Set(ids).size).toBe(2);
    expect(migrated.tasks[0].links['sec-projects']).toBe('shared-1');
    expect(migrated.tasks[0].links['sec-research']).toBe('shared-1-research');

    // Migrated output must pass strict v3 schema validation
    const validated = validateWorkspaceData(migrated, 3);
    expect(validated.ok).toBe(true);
  });
});
