import { describe, expect, it } from 'vitest';
import {
  filterSectionItems,
  formatEtaFromHoursMins,
  hexToRgba,
  isTaskOverdue,
  isValidCalendarDate,
  toSafeHref,
  parseEtaToHoursMins,
  sortTasksByClosestDeadline,
} from '../../src/data/workspaceHelpers';
import { computeRows, getSiblingKey, swapInList } from '../../src/data/layout';
import { deleteCustomSection, deleteSectionItem } from '../../src/data/deletion';
import type { CustomSection, SectionItem, Task } from '../../src/types/workspace';

describe('workspaceHelpers', () => {
  it('handles 00 channels accurately in hexToRgba', () => {
    expect(hexToRgba('#000000', 0.5)).toBe('rgba(0, 0, 0, 0.5)');
    expect(hexToRgba('#FF0000', 0.8)).toBe('rgba(255, 0, 0, 0.8)');
    expect(hexToRgba('#00FF00', 0.4)).toBe('rgba(0, 255, 0, 0.4)');
    expect(hexToRgba('#0000FF', 0.2)).toBe('rgba(0, 0, 255, 0.2)');
  });

  it('validates real calendar dates', () => {
    expect(isValidCalendarDate('2026-02-28')).toBe(true);
    expect(isValidCalendarDate('2024-02-29')).toBe(true);
    expect(isValidCalendarDate('2026-02-29')).toBe(false);
    expect(isValidCalendarDate('2026-99-99')).toBe(false);
    expect(isValidCalendarDate('2026-04-31')).toBe(false);
  });

  it('parses and formats ETA values', () => {
    expect(parseEtaToHoursMins('1h 30m')).toEqual({ hours: 1, mins: 30 });
    expect(formatEtaFromHoursMins(0, 0)).toBe('0m');
    expect(formatEtaFromHoursMins(2, 15)).toBe('2h 15m');
  });

  it('matches item shortNote in filterSectionItems', () => {
    const items: SectionItem[] = [
      { id: 'i1', sectionId: 's1', title: 'Dune', accentColor: '#3B82F6', coverVariant: 'orbit', shortNote: 'Desert planet classic', values: {} },
      { id: 'i2', sectionId: 's1', title: 'Foundation', accentColor: '#3B82F6', coverVariant: 'wave', shortNote: '', values: {} },
    ];
    expect(filterSectionItems(items, 's1', 'desert planet').map((i) => i.id)).toEqual(['i1']);
  });

  it('sorts tasks by closest deadline then shortest ETA', () => {
    const base = { notes: '', completed: false, isToday: false, priority: 'medium' as const, dueLabel: '', links: {} };
    const tasks: Task[] = [
      { ...base, id: 'nodate', title: 'No date', estimate: '15m', dueDate: '' },
      { ...base, id: 'later', title: 'Later', estimate: '30m', dueDate: '2026-12-10' },
      { ...base, id: 'earlier', title: 'Earlier', estimate: '2h', dueDate: '2026-11-01' },
    ];
    expect(sortTasksByClosestDeadline(tasks).map((t) => t.id)).toEqual(['earlier', 'later', 'nodate']);
  });

  it('detects overdue incomplete tasks and ignores completed or future tasks', () => {
    expect(isTaskOverdue('2020-01-01', false)).toBe(true);
    expect(isTaskOverdue('2020-01-01', true)).toBe(false);
    expect(isTaskOverdue('2099-12-31', false)).toBe(false);
    expect(isTaskOverdue('', false)).toBe(false);
  });

  it('sanitizes external URLs safely in toSafeHref', () => {
    expect(toSafeHref('https://example.com/path')).toBe('https://example.com/path');
    expect(toSafeHref('http://localhost:5173')).toBe('http://localhost:5173');
    expect(toSafeHref('example.com/docs')).toBe('https://example.com/docs');
    expect(toSafeHref('javascript:alert(1)')).toBeNull();
    expect(toSafeHref('data:text/html,hi')).toBeNull();
    expect(toSafeHref('   ')).toBeNull();
  });
});

describe('layout & deletion', () => {
  const sec = (id: string): CustomSection => ({ id, title: id, singularLabel: 'Item', accentColor: '#3B82F6', showCover: true, fields: [] });

  it('computes rows and siblings accurately', () => {
    const sections = [sec('s1'), sec('s2'), sec('s3')];
    const rows = computeRows(sections, 2, {});
    expect(rows).toHaveLength(2);
    expect(rows[0].pcts).toEqual([50, 50]);
    expect(rows[1].solo).toBe(true);
    expect(getSiblingKey('s1', sections, 2)).toBe('s2');
    expect(getSiblingKey('s3', sections, 2)).toBeNull();
    expect(swapInList(['a', 'b', 'c'], 'a', 'c')).toEqual(['c', 'b', 'a']);
  });

  it('unlinks tasks without deleting them when deleting items or sections', () => {
    const data = {
      sections: [sec('s1')],
      items: [{ id: 'i1', sectionId: 's1', title: 'Item 1', accentColor: '#3B82F6', coverVariant: 'orbit' as const, values: {} }],
      tasks: [{ id: 't1', title: 'Task 1', notes: '', completed: false, isToday: true, priority: 'medium' as const, estimate: '30m', dueDate: '', dueLabel: '', links: { s1: 'i1' } }],
      fluidRects: { s1: { pct: 50, h: 265 } },
      selectedSectionIds: ['s1'],
    };
    const afterItem = deleteSectionItem(data, 'i1');
    expect(afterItem.items).toHaveLength(0);
    expect(afterItem.tasks).toHaveLength(1);
    expect(afterItem.tasks[0].links).toEqual({});

    const afterSec = deleteCustomSection(data, 's1');
    expect(afterSec.sections).toHaveLength(0);
    expect(afterSec.items).toHaveLength(0);
    expect(afterSec.tasks).toHaveLength(1);
    expect(afterSec.tasks[0].links).toEqual({});
    expect(afterSec.fluidRects['s1']).toBeUndefined();
    expect(afterSec.selectedSectionIds).toEqual([]);
  });
});
